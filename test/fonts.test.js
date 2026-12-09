import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/db.js';
import { createStore } from '../src/store.js';

test('fixed and own fonts are saved, and only web links are accepted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  try {
    const store = createStore(db);
    const { id } = store.createTheme(store.createGroup('G'), { name: 'T' });
    store.saveFixedFonts(id, { headingName: 'Inter', headingUrl: 'https://example.com/inter.woff2' });
    store.addOwnFont(id, { label: 'Kod', name: 'Plex Mono', url: '' });
    assert.throws(() => store.addOwnFont(id, { label: 'X', name: 'X', url: 'javascript:alert(1)' }), /Länken/);
    assert.throws(() => store.saveFixedFonts(id, { headingUrl: 'https://example.com/a' }), /Namn/);
    assert.deepEqual(store.fontsOf(id).map((f) => [f.label, f.name]),
      [['Rubrik', 'Inter'], ['Kod', 'Plex Mono']]);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
