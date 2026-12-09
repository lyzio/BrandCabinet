// Reads a theme written as text. The format is the same as the JSON at /api/teman/:id.
import { InputError, normalizeHex, ROLES, SCALE_MODES } from './color.js';
import { FONT_ROLES, normalizeUrl } from './fonts.js';

const MAX_ITEMS = 50;

const text = (value, field, { required = false, max = 200 } = {}) => {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw new InputError(`Fältet "${field}" måste vara text`);
  }
  const result = (value ?? '').trim();
  if (required && !result) throw new InputError(`Fältet "${field}" saknas`);
  if (result.length > max) throw new InputError(`Fältet "${field}" är för långt`);
  return result;
};

function list(value, field) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => !item || typeof item !== 'object')) {
    throw new InputError(`Fältet "${field}" måste vara en lista`);
  }
  if (value.length > MAX_ITEMS) throw new InputError(`Fältet "${field}" har fler än ${MAX_ITEMS} rader`);
  return value;
}

// A fixed role gets its standard heading; without a role the entry needs its own label.
function roleAndLabel(item, roles, field, used) {
  const role = item.role ?? null;
  if (role === null) return { role, label: text(item.label, `${field}.label`, { required: true }) };
  if (!Object.hasOwn(roles, role)) {
    throw new InputError(`Okänd roll "${role}" i "${field}". Giltiga: ${Object.keys(roles).join(', ')} eller null`);
  }
  if (used.has(role)) throw new InputError(`Rollen "${role}" finns två gånger i "${field}"`);
  used.add(role);
  return { role, label: roles[role] };
}

export function parseTheme(source) {
  // Language models often wrap the answer in a code block.
  const body = String(source ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new InputError('Texten är inte giltig JSON');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new InputError('Texten måste vara ett tema');

  const scaleMode = data.scaleMode ?? 'both';
  if (!Object.hasOwn(SCALE_MODES, scaleMode)) {
    throw new InputError('Fältet "scaleMode" ska vara both, lighter eller darker');
  }
  const colorRoles = new Set();
  const fontRoles = new Set();
  return {
    name: text(data.name, 'name', { required: true }),
    description: text(data.description, 'description', { max: 1000 }),
    usageRule: text(data.usageRule, 'usageRule', { max: 5000 }),
    scaleMode,
    colors: list(data.colors, 'colors').map((c) => ({
      ...roleAndLabel(c, ROLES, 'colors', colorRoles),
      hex: normalizeHex(c.hex),
    })),
    fonts: list(data.fonts, 'fonts').map((f) => ({
      ...roleAndLabel(f, FONT_ROLES, 'fonts', fontRoles),
      name: text(f.name, 'fonts.name', { required: true }),
      url: normalizeUrl(f.url),
    })),
    icons: list(data.icons, 'icons').map((i) => {
      const url = normalizeUrl(i.url);
      if (!url) throw new InputError('Fältet "icons.url" saknas');
      return { name: text(i.name, 'icons.name', { required: true }), url };
    }),
  };
}
