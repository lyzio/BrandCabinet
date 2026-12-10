import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { EXAMPLE } from '../src/format.js';
import { parseTheme } from '../src/importer.js';

test('the documented example imports, also inside a code block', () => {
  assert.equal(parseTheme(EXAMPLE).colors.length, 7);
  assert.equal(parseTheme('```json\n' + EXAMPLE + '\n```').name, 'Ljust');
  const documented = /```json\n([\s\S]*?)\n```/.exec(readFileSync(new URL('../FORMAT.md', import.meta.url), 'utf8'))[1];
  assert.deepEqual(parseTheme(documented), parseTheme(EXAMPLE));
});

test('bad input is refused with a reason', () => {
  for (const [source, reason] of [
    ['nej', /giltig JSON/], ['{}', /name/], ['{"name":"x","scaleMode":"upp"}', /scaleMode/],
    ['{"name":"x","colors":[{"role":"lila","hex":"#000"}]}', /Okänd roll/],
    ['{"name":"x","colors":[{"role":"text","hex":"#000"},{"role":"text","hex":"#111"}]}', /två gånger/],
    ['{"name":"x","icons":[{"name":"a","url":"javascript:alert(1)"}]}', /Länken/],
  ]) assert.throws(() => parseTheme(source), reason, source);
});

test('import creates, round-trips, and replaces only after confirmation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const server = createApp(db, { adminAuth: 'proxy' }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(url + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  const read = async () => (await fetch(`${url}/api/teman/T-0001`)).json();
  try {
    await post('/admin/grupper', { name: 'G' });
    const created = await post('/admin/importera', { text: EXAMPLE, target: 'group:1' });
    assert.equal(created.headers.get('location'), '/admin/tema/T-0001');
    const exported = await read();
    // The export spells out all seven levels; everything else comes back as it went in.
    const again = parseTheme(JSON.stringify(exported));
    const example = parseTheme(EXAMPLE);
    assert.deepEqual({ ...again, typography: [] }, { ...example, typography: [] });
    assert.equal(again.typography.length, 7);
    for (const level of example.typography) {
      assert.deepEqual(again.typography.find((l) => l.level === level.level), level);
    }

    const text = JSON.stringify({ name: 'Nytt', colors: [{ role: 'primary', hex: '#000000' }] });
    const asked = await post('/admin/importera', { text, target: 'theme:T-0001' });
    assert.equal(asked.status, 200);
    assert.equal((await read()).name, 'Ljust');
    await post('/admin/importera', { text, target: 'theme:T-0001', confirm: 'yes' });
    const replaced = await read();
    assert.deepEqual([replaced.name, replaced.colors.length, replaced.fonts.length], ['Nytt', 1, 0]);

    assert.equal((await post('/admin/importera', { text: 'nej', target: 'group:1' })).status, 400);
    assert.match(await (await fetch(`${url}/format`)).text(), /Instruktion till en LLM/);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
