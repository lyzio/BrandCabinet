import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

test('typography, logos, CSS and duplicate', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const server = createApp(db, { adminAuth: 'proxy' }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(url + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  const json = async (id) => (await fetch(`${url}/api/teman/${id}`)).json();
  const t = '/admin/tema/T-0001';
  try {
    await post('/admin/grupper', { name: 'G' });
    await post('/admin/grupper/1/teman', { name: 'Ljust */' });
    await post(`${t}/farger`, { scaleMode: 'both', primary: '#A3195B', primaryAccent: '#016C5D',
      secondary: '#AA1B17', secondaryAccent: '#016975', background: '#FFFFFF', text: '#3B091F' });
    await post(`${t}/egna`, { label: 'Länkar', hex: '#005F73' });
    await post(`${t}/fonter`, { headingName: 'Inter', headingUrl: 'https://fontsource.org/fonts/inter',
      bodyName: 'Satoshi', bodyUrl: 'https://www.fontshare.com/fonts/satoshi' });

    await post(`${t}/typografi`, { h2_weight: '900', h2_italic: 'on', h2_color: 'secondary',
      h3_color: 'Länkar', h3_hover: 'text', body_weight: '500', body_indent: '12' });
    let theme = await json('T-0001');
    const level = (name) => theme.typography.find((l) => l.level === name);
    assert.equal(theme.typography.length, 7);
    assert.deepEqual([level('h1').hover, level('h2').hover, level('h2').hoverHex],
      ['primaryAccent', 'secondaryAccent', '#016975']);
    assert.deepEqual([level('h3').colorHex, level('h3').hover], ['#005F73', 'text']);

    // A new heading on your own color keeps the typography pointing at it.
    const own = db.prepare('SELECT id FROM colors WHERE role IS NULL').get().id;
    await post(`${t}/egna/${own}`, { label: 'Ramar', hex: '#005F73' });
    theme = await json('T-0001');
    assert.equal(level('h3').color, 'Ramar');

    assert.equal((await post(`${t}/typografi`, { h1_size: '4000' })).status, 400);
    assert.equal((await post(`${t}/logotyper`, { kind: 'logo', name: 'x', url: 'javascript:alert(1)' })).status, 400);
    await post(`${t}/logotyper`, { kind: 'favicon', name: 'Ikon', url: 'https://example.com/f.svg', usageRule: 'Alltid' });

    const response = await fetch(`${url}/api/teman/T-0001/css`);
    assert.match(response.headers.get('content-type'), /text\/css/);
    const css = await response.text();
    for (const part of [/--color-primary-accent: #016C5D/, /--color-own-ramar: #005F73/, /latin-900-italic/,
      /satoshi@500&/, /h2:hover \{\n {2}color: var\(--color-secondary-accent\)/, /p \{\n {2}text-indent: 12px/,
      /\.button-primary:hover/]) assert.match(css, part);
    assert.equal(css.split('*/').length, 2);

    const copy = await post(`${t}/duplicera`, { name: 'Mörkt' });
    assert.equal(copy.headers.get('location'), '/admin/tema/T-0002');
    const copied = await json('T-0002');
    const original = await json('T-0001');
    assert.deepEqual({ ...copied, id: original.id, name: original.name }, original);

    const page = await (await fetch(`${url}/tema/T-0001`)).text();
    assert.match(page, /<details class="preview-toggle"><summary>/);
    assert.equal((await fetch(`${url}${t}`)).status, 200);
    assert.equal((await fetch(`${url}/api/teman/T-0099/css`)).status, 404);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
