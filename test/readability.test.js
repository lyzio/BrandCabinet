import test from 'node:test';
import assert from 'node:assert/strict';
import { readabilityOf } from '../src/readability.js';

const colors = [
  { role: 'primary', hex: '#69353F' },
  { role: 'background', hex: '#1B2F33' },
  { role: 'text', hex: '#DED5C7' },
];

test('a dark claret fails as text on a dark background but works as a surface', () => {
  assert.deepEqual(readabilityOf(colors[0], colors), {
    asTextOnBackground: { contrast: 1.4, rating: 'fail' },
    asSurface: { textColor: '#DED5C7', contrast: 6.6, rating: 'AA' },
  });
});

test('the background has no note against itself, and a lone color has none', () => {
  assert.deepEqual(Object.keys(readabilityOf(colors[1], colors)), ['asSurface']);
  assert.equal(readabilityOf(colors[0], [colors[0]]), undefined);
});
