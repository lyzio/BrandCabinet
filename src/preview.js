// Mock preview of a theme and a WCAG readability check.
import { contrast, scale } from './color.js';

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

// Loads the theme's fonts where the link allows it; otherwise a locally installed font is used.
function fontLoading(fonts) {
  let faces = '';
  let sheets = '';
  const stacks = {};
  for (const font of fonts.filter((f) => f.role)) {
    const alias = `preview-${font.role}`;
    let first = '';
    if (/\.(woff2?|ttf|otf)(\?.*)?$/i.test(font.url)) {
      faces += `@font-face{font-family:'${alias}';src:url("${font.url}");font-display:swap}`;
      first = `'${alias}',`;
    } else if (font.url.startsWith('https://api.fontshare.com/')) {
      sheets += `<link rel="stylesheet" href="${esc(font.url)}">`;
    }
    stacks[font.role] = `${first}'${family(font.name)}',system-ui,sans-serif`;
  }
  // "<" cannot occur: URL normalization percent-encodes it.
  return { head: `${sheets}${faces ? `<style>${faces}</style>` : ''}`, stacks };
}

export function preview(theme, colors, fonts) {
  const by = Object.fromEntries(colors.filter((c) => c.role).map((c) => [c.role, c.hex]));
  if (!by.background || !by.text) {
    return `<section><h2>Förhandsvisning</h2>
      <p class="muted">Lägg in färgerna Bakgrund och Text för att se en förhandsvisning.</p></section>`;
  }
  const { head, stacks } = fontLoading(fonts);
  const font = (role) => esc(stacks[role] ?? 'system-ui,sans-serif');
  const own = colors.filter((c) => !c.role);
  return `<section><h2>Förhandsvisning</h2>${head}
    <div class="mock" style="background:${by.background};color:${by.text};font-family:${font('body')}">
      <h3 style="font-family:${font('heading')}">Rubriken ser ut så här</h3>
      <p>Brödtexten visar hur en vanlig mening läses mot bakgrunden. Åäö ÅÄÖ 0123456789.
        ${by.primaryAccent ? `<a style="color:${by.primaryAccent}">En länk i primär accent</a>.` : ''}</p>
      <div class="row">
        ${by.primary ? `<span class="mockbutton" style="background:${by.primary};color:${by.background}">Primär knapp</span>` : ''}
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
