import test from 'node:test';
import assert from 'node:assert/strict';
import { fontLoading } from '../src/preview.js';

const font = (id, url, role = null) => ({ id, role, name: 'Inter', url });

test('Fontsource and Fontshare links are turned into something the page can load', () => {
  const { head, shown, stacks } = fontLoading([
    font(1, 'https://fontsource.org/fonts/inter/download?static=5.3.1&variable=5.3.1', 'body'),
    font(2, 'https://www.fontshare.com/fonts/satoshi'),
    font(3, 'https://example.com/a.woff2'),
    font(4, 'https://example.com/page'),
  ]);
  assert.match(head, /fontsource\/fonts\/inter@latest\/latin-400-normal\.woff2/);
  assert.match(head, /latin-700-normal/);
  assert.match(head, /api\.fontshare\.com\/v2\/css\?f\[\]=satoshi@400,700/);
  assert.match(head, /url\("https:\/\/example\.com\/a\.woff2"\)/);
  assert.deepEqual([...shown.keys()], [1, 2, 3]);
  assert.match(stacks.body, /^'preview-1'/);
});
