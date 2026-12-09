import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { createFontSearch } from '../src/fontsearch.js';

// Stand-ins shaped like the answers of the real services.
const entry = (id, family, type = 'google') =>
  ({ id, family, type, category: 'sans-serif', license: 'OFL-1.1', weights: [400, 700], defSubset: 'latin' });
const answers = (url) => {
  if (url.includes('api.fontshare.com')) {
    return { fonts: [{ name: 'Sans Share', slug: 'sans-share', designers: [{ name: 'A. Designer' }] }] };
  }
  if (url.includes('api.fontsource.org')) {
    return [entry('noto-sans', 'Noto Sans'), entry('open-sans', 'Open Sans'), entry('other-sans', 'Other Sans', 'other')];
  }
  if (url.includes('/ofl/notosans/')) return 'name: "Noto Sans"\ndesigner: "Google"\n';
  if (url.includes('/ofl/opensans/')) return 'name: "Open Sans"\ndesigner: "Steve Matteson"\n';
  throw new Error(`unexpected ${url}`);
};
const fake = async (url) => answers(url);

test('fonts designed by Google are hidden by default; unknown designers are shown', async () => {
  const search = createFontSearch(fake);
  const found = await search('sans');
  assert.deepEqual(found.results.map((f) => [f.name, f.designers.join()]),
    [['Sans Share', 'A. Designer'], ['Open Sans', 'Steve Matteson'], ['Other Sans', '']]);
  assert.equal(found.hidden, 1);
  assert.equal((await search('sans', { includeGoogle: true })).results.length, 4);
  assert.equal(found.results[1].url, 'https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-normal.woff2');
});

test('one source failing still shows the other', async () => {
  const search = createFontSearch(async (url) => {
    if (url.includes('fontshare')) throw new Error('down');
    return answers(url);
  });
  const found = await search('other');
  assert.deepEqual([found.failed, found.results.length], [['Fontshare'], 1]);
});

test('a search result can be added to a theme', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  const server = createApp(db, { adminAuth: 'proxy', fontSearch: createFontSearch(fake) }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(url + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  try {
    await post('/admin/grupper', { name: 'G' });
    await post('/admin/grupper/1/teman', { name: 'T' });
    const page = await (await fetch(`${url}/admin/tema/T-0001/fontsok?q=sans`)).text();
    assert.match(page, /Open Sans/);
    assert.match(page, /@font-face\{font-family:'preview-1';src:url\("https:\/\/cdn\.jsdelivr\.net/);
    assert.match(page, /class="specimen"/);
    await post('/admin/tema/T-0001/fontsok', { role: 'body', name: 'Open Sans', url: 'https://example.com/a.woff2' });
    await post('/admin/tema/T-0001/fontsok', { role: '', label: 'Kod', name: 'Mono', url: '' });
    const theme = await (await fetch(`${url}/api/teman/T-0001`)).json();
    assert.deepEqual(theme.fonts.map((f) => f.label), ['Brödtext', 'Kod']);
  } finally {
    server.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
