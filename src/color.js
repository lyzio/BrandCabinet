export class InputError extends Error {}

export const ROLES = {
  primary: 'Primär',
  primaryAccent: 'Primär accent',
  secondary: 'Sekundär',
  secondaryAccent: 'Sekundär accent',
  background: 'Bakgrund',
  text: 'Text',
};

export const SCALE_MODES = { both: 'Åt båda håll', lighter: 'Ljusare', darker: 'Mörkare' };

// At most 5 shades per color, the base color included.
const STEPS = { both: [-40, -20, 0, 20, 40], lighter: [0, 20, 40, 60, 80], darker: [-80, -60, -40, -20, 0] };

export function normalizeHex(value) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? '').trim());
  if (!match) throw new InputError('Ogiltig färgkod, skriv till exempel #A3195B');
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join('') : match[1];
  return `#${digits.toUpperCase()}`;
}

// sRGB <-> OKLab (Björn Ottosson), so lightness can change while the hue stays.
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toOklab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

// step is the share of the way to white (positive) or black (negative), in percent.
function shade(hex, step) {
  if (step === 0) return hex;
  const [L, a, b] = toOklab(hex);
  const lightness = L + (step > 0 ? 1 - L : L) * (step / 100);
  return fromOklab(lightness, a, b);
}

// Lowers the saturation only as far as needed to stay a displayable color.
function fromOklab(L, a, b) {
  let rgb;
  for (let keep = 100; keep >= 0; keep -= 1) {
    rgb = toRgb(L, (a * keep) / 100, (b * keep) / 100);
    if (rgb.every((c) => c >= -0.0001 && c <= 1.0001)) break;
  }
  const channel = (c) => Math.round(toGamma(Math.min(1, Math.max(0, c))) * 255);
  return `#${rgb.map((c) => channel(c).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export const scale = (hex, mode) => STEPS[mode].map((step) => ({ step, hex: shade(hex, step) }));

// WCAG 2 contrast ratio, 1 to 21.
export function contrast(first, second) {
  const luminance = (hex) => [0.2126, 0.7152, 0.0722].reduce(
    (sum, weight, i) => sum + weight * toLinear(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255), 0);
  const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

// Hues on the color wheel: secondary is a neighbor (+30°), each accent is the complement (+180°).
const HUE_TURNS = { primaryAccent: 180, secondary: 30, secondaryAccent: 210 };

export function suggest(primary, dark = false) {
  const base = normalizeHex(primary);
  const [L, a, b] = toOklab(base);
  const chroma = Math.hypot(a, b);
  const hue = Math.atan2(b, a);
  const make = (lightness, c, h) => fromOklab(lightness, c * Math.cos(h), c * Math.sin(h));

  // Background and text borrow a little of the primary hue.
  const background = make(dark ? 0.18 : 0.97, Math.min(chroma, 0.012), hue);
  const text = make(dark ? 0.95 : 0.24, Math.min(chroma, dark ? 0.02 : 0.08), hue);

  // Accents and secondary keep the primary's lightness unless that gives less than 3:1.
  const turned = (degrees) => {
    const h = hue + (degrees * Math.PI) / 180;
    let lightness = L;
    let hex = make(lightness, chroma, h);
    while (contrast(hex, background) < 3 && (dark ? lightness < 1 : lightness > 0)) {
      lightness += dark ? 0.01 : -0.01;
      hex = make(lightness, chroma, h);
    }
    return hex;
  };
  const turnedColors = Object.entries(HUE_TURNS).map(([role, degrees]) => [role, turned(degrees)]);
  return { ...Object.fromEntries(turnedColors), background, text };
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const rgb = (hex) => channels(hex);

// The plain formula, without a print colour profile: a guide, not a proof.
export function cmyk(hex) {
  const [r, g, b] = channels(hex).map((c) => c / 255);
  const k = 1 - Math.max(r, g, b);
  if (k === 1) return [0, 0, 0, 100];
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100));
}
