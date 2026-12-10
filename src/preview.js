// Mock preview of a theme and a WCAG readability check.
import { contrast, scale } from './color.js';
import { buttonRules, levelRules, wantedFaces } from './css.js';
import { findByKey, resolveTypography } from './typography.js';

const esc = (value) => String(value).replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const family = (name) => String(name).replace(/[^\p{L}\p{N} _-]/gu, '');
const ratio = (value) => `${(Math.floor(value * 10) / 10).toFixed(1).replace('.', ',')}:1`;

export const verdict = (value) => {
  if (value >= 7) return 'Mycket bra (AAA)';
  if (value >= 4.5) return 'Bra för all text (AA)';
  if (value >= 3) return 'Bara stor text och ikoner';
  return 'Svårläst';
};

const CDN = 'https://cdn.jsdelivr.net/fontsource/fonts';

const face = (alias, url, weight = '', style = '') =>
  `@font-face{font-family:'${alias}';src:url("${url}");font-display:swap`
  + `${weight && `;font-weight:${weight}`}${style && `;font-style:${style}`}}`;

// 400 and 700 are always loaded; other weights and italics only when the typography uses them.
function extras(used) {
  const keys = new Set(used.map(({ weight, italic }) => `${weight}${italic ? 'i' : ''}`));
  keys.delete('400');
  keys.delete('700');
  return [...keys].map((k) => ({ weight: Number.parseInt(k, 10), italic: k.endsWith('i') }));
}

// How a font link can be shown in the browser. null when the link gives nothing to load.
function loader(alias, { name, url }, used) {
  // A Fontsource page or download link names the font: use its files for showing it.
  const id = /^https:\/\/(?:www\.)?fontsource\.org\/fonts\/([a-z0-9-]+)/.exec(url)?.[1]
    ?? /^https:\/\/api\.fontsource\.org\/v1\/(?:download|fonts)\/([a-z0-9-]+)/.exec(url)?.[1];
  if (id) {
    const file = (weight, style) => `${CDN}/${id}@latest/latin-${weight}-${style}.woff2`;
    const faces = [{ weight: 400 }, { weight: 700 }, ...extras(used)].map(({ weight, italic }) => {
      const style = italic ? 'italic' : 'normal';
      return face(alias, file(weight, style), weight, italic ? style : '');
    });
    return { faces: faces.join(''), sheets: [], family: alias };
  }
  // "<" cannot occur in the URL: normalization percent-encodes it.
  if (/\.(woff2?|ttf|otf)(\?.*)?$/i.test(url)) return { faces: face(alias, url), sheets: [], family: alias };
  const slug = /^https:\/\/(?:www\.)?fontshare\.com\/fonts\/([a-z0-9-]+)/.exec(url)?.[1];
  if (slug) {
    // One sheet per extra weight, so a weight the font lacks does not take the others with it.
    // Fontshare numbers italics as weight + 1.
    const css = (list) => `https://api.fontshare.com/v2/css?f[]=${slug}@${list}&display=swap`;
    const sheets = [css('400,700'), ...extras(used).map((e) => css(e.weight + (e.italic ? 1 : 0)))];
    return { faces: '', sheets, family: family(name) };
  }
  return url.startsWith('https://api.fontshare.com/') ? { faces: '', sheets: [url], family: family(name) } : null;
}

// Everything needed to show the theme's fonts, and the font stack for each of them.
export function fontLoading(fonts, wanted = new Map()) {
  let faces = '';
  const sheets = [];
  const stacks = {};
  const shown = new Map();
  for (const font of fonts) {
    const found = loader(`preview-${font.id}`, font, wanted.get(font.id) ?? []);
    faces += found?.faces ?? '';
    sheets.push(...(found?.sheets ?? []));
    const stack = `${found ? `'${found.family}',` : ''}'${family(font.name)}',system-ui,sans-serif`;
    if (found) shown.set(font.id, stack);
    stacks[font.role ?? font.label] ??= stack;
  }
  const links = sheets.map((url) => `<link rel="stylesheet" href="${esc(url)}">`).join('');
  return { head: `${links}${faces ? `<style>${faces}</style>` : ''}`, faces, sheets, stacks, shown };
}

// Closed until you open it.
const toggle = (content) => `<section><details class="preview-toggle"><summary>Förhandsvisning</summary>${content}</details></section>`;

export function preview(theme, colors, fonts, typography = []) {
  const by = Object.fromEntries(colors.filter((c) => c.role).map((c) => [c.role, c.hex]));
  if (!by.background || !by.text) {
    return toggle('<p class="muted">Lägg in färgerna Bakgrund och Text för att se en förhandsvisning.</p>');
  }
  const levels = resolveTypography(typography, colors);
  const { head, stacks } = fontLoading(fonts, wantedFaces(levels, fonts));
  const options = { root: '.preview', color: (key) => findByKey(colors, key).hex };
  const css = (by.primaryAccent ? `.preview a { color: ${by.primaryAccent}; }\n` : '')
    + levelRules(levels, { ...options, font: (key) => stacks[key] ?? 'system-ui,sans-serif' })
    + buttonRules(colors, options);
  const own = colors.filter((c) => !c.role);
  return toggle(`${head}<style>${css}</style>
    <div class="mock preview" style="background:${by.background}">
      <h1>Rubriken ser ut så här</h1>
      <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio, praesent libero.
        Sed cursus ante dapibus diam, sed nisi. Nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum.
        ${by.primaryAccent ? '<a href="#">Fusce nec tellus sed augue</a>.' : ''}</p>
      <h2>Underrubriken ser ut så här</h2>
      <p>Curabitur sodales ligula in libero. Sed dignissim lacinia nunc, curabitur tortor. Pellentesque nibh,
        aenean quam, in scelerisque sem at dolor. Maecenas mattis, sed convallis tristique sem. Proin ut ligula
        vel nunc egestas porttitor, morbi lectus risus iaculis vel suscipit quis luctus non massa.</p>
      <h3>Rubriknivå 3</h3><h4>Rubriknivå 4</h4><h5>Rubriknivå 5</h5><h6>Rubriknivå 6</h6>
      <div class="row">
        ${by.primary ? '<button type="button" class="mockbutton button-primary">Primär knapp</button>' : ''}
        ${by.secondary ? '<button type="button" class="mockbutton button-secondary">Sekundär knapp</button>' : ''}
        ${by.secondaryAccent ? `<span style="color:${by.secondaryAccent}">Detalj i sekundär accent</span>` : ''}
      </div>
      ${own.map((c) => `<span class="owncolor" style="color:${c.hex}">Text i färgen ${esc(c.label)}</span>`).join('')}
    </div>`);
}

export function readability(colors, scaleMode) {
  const background = colors.find((c) => c.role === 'background')?.hex;
  const text = colors.find((c) => c.role === 'text')?.hex;
  if (colors.length < 2) return '';

  const table = background ? `<table><thead><tr><th>Mot bakgrunden</th><th>Kontrast</th><th>Bedömning</th></tr></thead>
    <tbody>${colors.filter((c) => c.role !== 'background').map((c) => {
    const value = contrast(c.hex, background);
    return `<tr><td><i style="background:${c.hex}"></i>${esc(c.label)}</td><td>${ratio(value)}</td><td>${verdict(value)}</td></tr>`;
  }).join('')}</tbody></table>` : '';

  const options = (selected) => colors.map((c) => `<optgroup label="${esc(c.label)}">${scale(c.hex, scaleMode).map((s) =>
    `<option value="${s.hex}"${s.step === 0 && s.hex === selected ? ' selected' : ''}>${esc(c.label)} ${s.step === 0 ? 'grund' : `${s.step > 0 ? '+' : '−'}${Math.abs(s.step)} %`} ${s.hex}</option>`).join('')}</optgroup>`).join('');

  return `<section><h2>Läsbarhet</h2>${table}
    <div id="check"><h3>Prova själv</h3>
      <div class="row"><label>Text<select name="fg">${options(text ?? colors[0].hex)}</select></label>
        <label>Bakgrund<select name="bg">${options(background ?? colors[1].hex)}</select></label></div>
      <div class="mock"><p>Går det här att läsa utan att anstränga sig?</p><p class="small">Och i liten stil, till exempel en bildtext?</p></div>
      <output></output></div>
    <script src="/check.js" defer></script></section>`;
}
