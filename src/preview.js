// Mock preview of a theme and a WCAG readability check.
import { contrast, scale } from './color.js';
import { textOn } from './readability.js';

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

const face = (alias, url, weight = '') =>
  `@font-face{font-family:'${alias}';src:url("${url}");font-display:swap${weight && `;font-weight:${weight}`}}`;

// How a font link can be shown in the browser. null when the link gives nothing to load.
function loader(alias, { name, url }) {
  // A Fontsource page or download link names the font: use its files for showing it.
  const id = /^https:\/\/(?:www\.)?fontsource\.org\/fonts\/([a-z0-9-]+)/.exec(url)?.[1]
    ?? /^https:\/\/api\.fontsource\.org\/v1\/(?:download|fonts)\/([a-z0-9-]+)/.exec(url)?.[1];
  if (id) {
    const file = (weight) => `${CDN}/${id}@latest/latin-${weight}-normal.woff2`;
    return { faces: face(alias, file(400), 400) + face(alias, file(700), 700), family: alias };
  }
  // "<" cannot occur in the URL: normalization percent-encodes it.
  if (/\.(woff2?|ttf|otf)(\?.*)?$/i.test(url)) return { faces: face(alias, url), family: alias };
  const slug = /^https:\/\/(?:www\.)?fontshare\.com\/fonts\/([a-z0-9-]+)/.exec(url)?.[1];
  const sheet = slug ? `https://api.fontshare.com/v2/css?f[]=${slug}@400,700&display=swap`
    : url.startsWith('https://api.fontshare.com/') ? url : null;
  return sheet ? { sheet, family: family(name) } : null;
}

// Everything the page needs to show the theme's fonts, and the font stack for each of them.
export function fontLoading(fonts) {
  let faces = '';
  let sheets = '';
  const stacks = {};
  const shown = new Map();
  for (const font of fonts) {
    const found = loader(`preview-${font.id}`, font);
    if (found?.faces) faces += found.faces;
    if (found?.sheet) sheets += `<link rel="stylesheet" href="${esc(found.sheet)}">`;
    const stack = `${found ? `'${found.family}',` : ''}'${family(font.name)}',system-ui,sans-serif`;
    if (found) shown.set(font.id, stack);
    if (font.role) stacks[font.role] = stack;
  }
  return { head: `${sheets}${faces ? `<style>${faces}</style>` : ''}`, stacks, shown };
}

export function preview(theme, colors, fonts) {
  const by = Object.fromEntries(colors.filter((c) => c.role).map((c) => [c.role, c.hex]));
  if (!by.background || !by.text) {
    return `<section><h2>Förhandsvisning</h2>
      <p class="muted">Lägg in färgerna Bakgrund och Text för att se en förhandsvisning.</p></section>`;
  }
  const { stacks } = fontLoading(fonts);
  const font = (role) => esc(stacks[role] ?? 'system-ui,sans-serif');
  const own = colors.filter((c) => !c.role);
  return `<section><h2>Förhandsvisning</h2>
    <div class="mock" style="background:${by.background};color:${by.text};font-family:${font('body')}">
      <h3 style="font-family:${font('heading')}">Rubriken ser ut så här</h3>
      <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio, praesent libero.
        Sed cursus ante dapibus diam, sed nisi. Nulla quis sem at nibh elementum imperdiet, duis sagittis ipsum.
        ${by.primaryAccent ? `<a style="color:${by.primaryAccent}">Fusce nec tellus sed augue</a>.` : ''}</p>
      <h4 style="font-family:${font('heading')}">Underrubriken ser ut så här</h4>
      <p>Curabitur sodales ligula in libero. Sed dignissim lacinia nunc, curabitur tortor. Pellentesque nibh,
        aenean quam, in scelerisque sem at dolor. Maecenas mattis, sed convallis tristique sem. Proin ut ligula
        vel nunc egestas porttitor, morbi lectus risus iaculis vel suscipit quis luctus non massa.</p>
      <div class="row">
        ${by.primary ? `<span class="mockbutton" style="background:${by.primary};color:${textOn(by.primary, colors).hex}">Primär knapp</span>` : ''}
        ${by.secondary ? `<span class="mockbutton" style="border:2px solid ${by.secondary};color:${by.secondary}">Sekundär knapp</span>` : ''}
        ${by.secondaryAccent ? `<span style="color:${by.secondaryAccent}">Detalj i sekundär accent</span>` : ''}
      </div>
      ${own.map((c) => `<p style="color:${c.hex}">Text i färgen ${esc(c.label)}</p>`).join('')}
    </div></section>`;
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
