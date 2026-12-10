// A theme as CSS. The preview on the site uses the same rules as the downloaded file.
import { scale } from './color.js';
import { fontLoading } from './preview.js';
import { textOn } from './readability.js';
import { findByKey, resolveTypography } from './typography.js';

const slug = (text) => String(text).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const kebab = (role) => role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

// CSS variable name for every color, unique also when two headings look alike.
function colorNames(colors) {
  const used = new Set();
  return new Map(colors.map((c) => {
    const base = c.role ? `--color-${kebab(c.role)}` : `--color-own-${slug(c.label)}`;
    let name = base;
    for (let n = 2; used.has(name); n += 1) name = `${base}-${n}`;
    used.add(name);
    return [c, name];
  }));
}

const rule = (selector, declarations) => (declarations.length
  ? `${selector} {\n${declarations.map((d) => `  ${d};\n`).join('')}}\n` : '');

// root is "" for a whole page, or a class when the rules should only reach the preview.
export function levelRules(levels, { root = '', font, color }) {
  const inside = (selector) => (root ? `${root} ${selector}` : selector);
  return levels.map((l) => {
    const isBody = l.level === 'body';
    const base = isBody ? root || 'body' : inside(l.level);
    const declarations = [
      `font-family: ${font(l.font)}`,
      `font-weight: ${l.weight}`,
      `font-size: ${l.size}px`,
      `line-height: ${l.lineHeight}`,
      `font-style: ${l.italic ? 'italic' : 'normal'}`,
      `text-transform: ${l.uppercase ? 'uppercase' : 'none'}`,
    ];
    if (!isBody) declarations.push(`text-indent: ${l.indent}px`);
    if (l.colorHex) declarations.push(`color: ${color(l.color)}`);
    // The body indent and hover belong to paragraphs, not to everything on the page.
    const paragraph = isBody ? inside('p') : base;
    return rule(base, declarations)
      + (isBody && l.indent ? rule(paragraph, [`text-indent: ${l.indent}px`]) : '')
      + (l.hoverHex ? rule(`${paragraph}:hover`, [`color: ${color(l.hover)}`]) : '');
  }).join('');
}

// Primary is filled, secondary outlined. Hover fills with the matching accent.
export function buttonRules(colors, { root = '', color }) {
  const by = (role) => findByKey(colors, role);
  const prefix = root ? `${root} ` : '';
  return ['primary', 'secondary'].map((role) => {
    const base = by(role);
    if (!base) return '';
    const accent = by(`${role}Accent`);
    const selector = `${prefix}.button-${role}`;
    const text = (surface) => textOn(surface, colors)?.hex;
    const normal = [`border: 2px solid ${color(role)}`];
    if (role === 'primary') {
      normal.push(`background: ${color(role)}`);
      if (text(base.hex)) normal.push(`color: ${text(base.hex)}`);
    } else {
      normal.push('background: transparent', `color: ${color(role)}`);
    }
    const hover = accent ? [`border-color: ${color(`${role}Accent`)}`, `background: ${color(`${role}Accent`)}`] : [];
    if (accent && text(accent.hex)) hover.push(`color: ${text(accent.hex)}`);
    return rule(selector, normal) + rule(`${selector}:hover`, hover);
  }).join('');
}

// Which weights and styles each font is used in, so that they can be loaded.
export function wantedFaces(levels, fonts) {
  const wanted = new Map();
  for (const level of levels) {
    const font = findByKey(fonts, level.font);
    if (!font) continue;
    wanted.set(font.id, [...(wanted.get(font.id) ?? []), { weight: level.weight, italic: level.italic }]);
  }
  return wanted;
}

export function themeCss(theme, { colors, fonts, typography }) {
  const levels = resolveTypography(typography, colors);
  const loading = fontLoading(fonts, wantedFaces(levels, fonts));
  const names = colorNames(colors);
  const color = (key) => `var(${names.get(findByKey(colors, key))})`;
  const fontName = (key) => (findByKey(fonts, key) ? `var(--font-${slug(key)})` : 'system-ui, sans-serif');

  const variables = colors.flatMap((c) => [
    `${names.get(c)}: ${c.hex}`,
    ...scale(c.hex, theme.scaleMode).filter((s) => s.step !== 0)
      .map((s) => `${names.get(c)}-${s.step > 0 ? 'plus' : 'minus'}-${Math.abs(s.step)}: ${s.hex}`),
  ]);
  for (const [key, stack] of Object.entries(loading.stacks)) variables.push(`--font-${slug(key)}: ${stack}`);

  const title = `${theme.name} (${theme.id})`.replaceAll('*/', '* /');
  return [
    `/* ${title} */\n`,
    loading.sheets.map((url) => `@import url("${url}");\n`).join(''),
    loading.faces,
    loading.faces ? '\n' : '',
    rule(':root', variables),
    findByKey(colors, 'background') ? rule('body', [`background: ${color('background')}`]) : '',
    levelRules(levels, { font: fontName, color }),
    buttonRules(colors, { color }),
  ].join('');
}
