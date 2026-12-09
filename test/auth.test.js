import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

async function withServer(options, run) {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const server = createApp(db, options).listen(0);
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
const basic = (password) => ({ authorization: `Basic ${Buffer.from(`x:${password}`).toString('base64')}` });

test('admin is locked by default, while reading stays open', () => withServer({}, async (url) => {
  assert.equal((await fetch(`${url}/admin`)).status, 403);
  const post = await fetch(`${url}/admin/grupper`, { method: 'POST', body: new URLSearchParams({ name: 'x' }) });
  assert.equal(post.status, 403);
  assert.equal((await fetch(url)).status, 200);
  assert.deepEqual(await (await fetch(`${url}/api/teman`)).json(), []);
}));

test('a password protects admin and repeated failures are stopped', () =>
  withServer({ adminPassword: 'hemligt lösen' }, async (url) => {
    const get = (headers) => fetch(`${url}/admin`, { headers }).then((r) => r.status);
    assert.equal(await get(), 401);
    assert.equal(await get(basic('hemligt lösen')), 200);
    for (let i = 0; i < 10; i += 1) assert.equal(await get(basic('fel')), 401);
    assert.equal(await get(basic('hemligt lösen')), 429);
  }));
