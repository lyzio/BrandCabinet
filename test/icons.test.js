import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/db.js';
import { createStore } from '../src/store.js';

test('icon links and the usage rule are saved with the theme', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  try {
    const store = createStore(db);
    const { id } = store.createTheme(store.createGroup('G'), { name: 'T' });
    store.addIcon(id, { name: 'Ikoner', url: 'https://example.com/icons' });
    assert.throws(() => store.addIcon(id, { name: 'X', url: '' }), /Länk/);
    store.saveUsageRule(id, 'Accent bara på knappar\r\n');
    assert.equal(store.getTheme(id).usageRule, 'Accent bara på knappar');
    assert.equal(store.iconsOf(id).length, 1);
    store.deleteTheme(id);
    assert.equal(db.prepare('SELECT count(*) AS n FROM icons').get().n, 0);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
