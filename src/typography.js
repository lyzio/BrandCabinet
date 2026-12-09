// Typography levels: body text and H1–H6, each with its own settings.
import { InputError } from './color.js';

export const LEVELS = { body: 'Brödtext', h1: 'H1', h2: 'H2', h3: 'H3', h4: 'H4', h5: 'H5', h6: 'H6' };
export const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const DEFAULTS = {
  body: { weight: 400, size: 16, lineHeight: 1.6 },
  h1: { weight: 700, size: 40, lineHeight: 1.2 },
  h2: { weight: 700, size: 32, lineHeight: 1.25 },
  h3: { weight: 700, size: 26, lineHeight: 1.3 },
  h4: { weight: 600, size: 22, lineHeight: 1.35 },
  h5: { weight: 600, size: 18, lineHeight: 1.4 },
  h6: { weight: 600, size: 16, lineHeight: 1.4 },
};

export const defaultFont = (level) => (level === 'body' ? 'body' : 'heading');
// Text in Secondary gets the secondary accent, everything else the primary accent.
export const defaultHover = (color) => (color === 'secondary' ? 'secondaryAccent' : 'primaryAccent');

function number(value, field, [min, max], fallback) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const result = Number(String(value).replace(',', '.'));
  if (!(result >= min && result <= max)) throw new InputError(`${field} ska vara mellan ${min} och ${max}`);
  return result;
}

const key = (value) => String(value ?? '').trim().slice(0, 200);
const checked = (value) => value === true || value === 'on' || value === '1' || value === 1;

// Validates one level from a form or an imported text. An empty font, color or hover means "default".
export function parseLevel(level, input) {
  if (!Object.hasOwn(LEVELS, level)) {
    throw new InputError(`Okänd nivå "${level}". Giltiga: ${Object.keys(LEVELS).join(', ')}`);
  }
  const name = LEVELS[level];
  const base = DEFAULTS[level];
  const weight = number(input.weight, `${name}: vikt`, [100, 900], base.weight);
  if (!WEIGHTS.includes(weight)) throw new InputError(`${name}: vikt ska vara 100, 200 … 900`);
  const font = key(input.font);
  const color = key(input.color);
  const hover = key(input.hover);
  return {
    level,
    font: font === defaultFont(level) ? '' : font,
    weight,
    size: number(input.size, `${name}: storlek`, [8, 200], base.size),
    lineHeight: number(input.lineHeight, `${name}: radhöjd`, [0.8, 3], base.lineHeight),
    italic: checked(input.italic),
    uppercase: checked(input.uppercase),
    indent: number(input.indent, `${name}: indrag`, [0, 200], 0),
    color: color === 'text' ? '' : color,
    hover: hover === defaultHover(color || 'text') ? '' : hover,
  };
}

// A fixed role by its name, otherwise your own entry by its heading.
export const findByKey = (items, name) =>
  items.find((i) => i.role === name) ?? items.find((i) => !i.role && i.label === name);

// All seven levels with every value filled in.
export function resolveTypography(rows, colors) {
  return Object.keys(LEVELS).map((level) => {
    const row = rows.find((r) => r.level === level) ?? parseLevel(level, {});
    const color = row.color || 'text';
    const hover = row.hover || defaultHover(color);
    return {
      ...row,
      font: row.font || defaultFont(level),
      color,
      hover,
      colorHex: findByKey(colors, color)?.hex ?? null,
      hoverHex: findByKey(colors, hover)?.hex ?? null,
    };
  });
}
