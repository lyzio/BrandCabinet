import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { createStore } from '../src/store.js';

test('themes are readable as JSON', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const store = createStore(db);
  const { id } = store.createTheme(store.createGroup('Grupp'), { name: 'Ljust' });
  store.saveFixedColors(id, 'both', { primary: '#A3195B' });
  const server = createApp(db).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/api/teman`;
  try {
    assert.equal((await (await fetch(url)).json())[0].url, '/api/teman/T-0001');
    const theme = await (await fetch(`${url}/T-0001`)).json();
    assert.equal(theme.group, 'Grupp');
    assert.equal(theme.colors[0].role, 'primary');
    assert.equal(theme.colors[0].scale.length, 5);
    assert.equal((await fetch(`${url}/T-0099`)).status, 404);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
