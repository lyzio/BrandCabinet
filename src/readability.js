// Readability notes for the JSON, so a reader does not have to work out contrast itself (WCAG 2).
import { contrast } from './color.js';

const oneDecimal = (value) => Math.floor(value * 10) / 10;

export const rating = (value) => {
  if (value >= 7) return 'AAA';
  if (value >= 4.5) return 'AA';
  if (value >= 3) return 'AA-large';
  return 'fail';
};

const judge = (value) => ({ contrast: oneDecimal(value), rating: rating(value) });

// Of the theme's text and background color, the one that reads best on the given surface.
export function textOn(surface, colors) {
  return colors.filter((c) => (c.role === 'text' || c.role === 'background') && c.hex !== surface)
    .map((c) => ({ hex: c.hex, value: contrast(c.hex, surface) }))
    .sort((a, b) => b.value - a.value)[0];
}

// Notes for one base color; undefined when the theme has nothing to compare with.
export function readabilityOf(color, colors) {
  const background = colors.find((c) => c.role === 'background');
  const notes = {};
  if (background && color.role !== 'background') {
    notes.asTextOnBackground = judge(contrast(color.hex, background.hex));
  }
  const best = textOn(color.hex, colors);
  if (best) notes.asSurface = { textColor: best.hex, ...judge(best.value) };
  return Object.keys(notes).length ? notes : undefined;
}
