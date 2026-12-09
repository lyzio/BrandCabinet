import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

test('create a group and a theme, view them, and block foreign posts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const server = createApp(db, { adminAuth: 'proxy' }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields, headers) => fetch(url + path,
    { method: 'POST', body: new URLSearchParams(fields), headers, redirect: 'manual' });
  try {
    assert.equal((await post('/admin/grupper', { name: '<Grupp>' })).status, 303);
    assert.equal((await post('/admin/grupper/1/teman', { name: 'Ljust' })).status, 303);

    const home = await (await fetch(url)).text();
    assert.match(home, /&lt;Grupp&gt;/);
    assert.match(home, /T-0001/);
    assert.equal((await fetch(`${url}/tema/T-0001`)).status, 200);
    assert.equal((await fetch(`${url}/tema/T-0099`)).status, 404);
    assert.equal((await fetch(`${url}/fonts/inter-latin-400-normal.woff2`)).status, 200);

    assert.equal((await post('/admin/grupper', { name: ' ' })).status, 400);
    assert.equal((await post('/admin/grupper/1/ta-bort', {})).status, 409);
    assert.equal((await post('/admin/grupper', { name: 'x' }, { 'sec-fetch-site': 'same-site' })).status, 403);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
