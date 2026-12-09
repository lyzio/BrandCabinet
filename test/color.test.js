import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cmyk, contrast, normalizeHex, rgb, scale, suggest } from '../src/color.js';
import { openDb } from '../src/db.js';
import { createStore } from '../src/store.js';

test('color codes are normalized and bad ones refused', () => {
  assert.equal(normalizeHex('a3195b'), '#A3195B');
  assert.equal(normalizeHex('#abc'), '#AABBCC');
  assert.throws(() => normalizeHex('red'), /Ogiltig färgkod/);
});

test('scales have 5 shades, the base included, and match the approved sample B', () => {
  assert.deepEqual(scale('#A3195B', 'both').map((s) => s.hex),
    ['#520129', '#7C0141', '#A3195B', '#C74079', '#EC6398']);
  for (const mode of ['lighter', 'darker']) {
    const shades = scale('#A3195B', mode);
    assert.equal(shades.length, 5);
    assert.equal(shades.filter((s) => s.hex === '#A3195B').length, 1);
  }
});

test('fixed and own colors are saved, and a bad code saves nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  try {
    const store = createStore(db);
    const { id } = store.createTheme(store.createGroup('G'), { name: 'T' });
    store.saveFixedColors(id, 'lighter', { primary: '#a3195b' });
    store.addOwnColor(id, { label: 'Länkar', hex: '#005f73' });
    assert.throws(() => store.saveFixedColors(id, 'darker', { primary: '#000', text: 'nej' }));
    assert.equal(store.getTheme(id).scaleMode, 'lighter');
    assert.deepEqual(store.colorsOf(id).map((c) => [c.label, c.hex]),
      [['Primär', '#A3195B'], ['Länkar', '#005F73']]);
    store.saveFixedColors(id, 'lighter', {});
    assert.deepEqual(store.colorsOf(id).map((c) => c.label), ['Länkar']);
    store.deleteTheme(id);
    assert.equal(db.prepare('SELECT count(*) AS n FROM colors').get().n, 0);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('suggestions have readable contrast on light and dark backgrounds', () => {
  for (const primary of ['#A3195B', '#FFE600', '#001133', '#808080', '#000000', '#FFFFFF']) {
    for (const dark of [false, true]) {
      const s = suggest(primary, dark);
      assert.ok(contrast(s.text, s.background) >= 4.5, `text ${primary} ${dark}`);
      for (const role of ['primaryAccent', 'secondary', 'secondaryAccent']) {
        assert.ok(contrast(s[role], s.background) >= 3, `${role} ${primary} ${dark}`);
      }
    }
  }
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
});

test('RGB and CMYK values of a color', () => {
  assert.deepEqual(rgb('#A3195B'), [163, 25, 91]);
  assert.deepEqual(cmyk('#A3195B'), [0, 85, 44, 36]);
  assert.deepEqual(cmyk('#000000'), [0, 0, 0, 100]);
  assert.deepEqual(cmyk('#FFFFFF'), [0, 0, 0, 0]);
});
