import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/db.js';
import { createStore } from '../src/store.js';

function withStore(run) {
  const dir = mkdtempSync(join(tmpdir(), 'brandcabinet-'));
  const db = openDb(dir);
  try {
    run(createStore(db));
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('themes get automatic IDs that are never reused', () => withStore((store) => {
  const group = store.createGroup('Grupp');
  const first = store.createTheme(group, { name: 'Light' });
  assert.equal(first.id, 'T-0001');
  store.deleteTheme(first.id);
  assert.equal(store.createTheme(group, { name: 'Dark' }).id, 'T-0002');
}));

test('a theme can be read and updated', () => withStore((store) => {
  const group = store.createGroup('Grupp');
  const { id } = store.createTheme(group, { name: 'Dark', description: 'Night' });
  store.updateTheme(id, { name: 'Dark mode', description: 'Evenings' });
  assert.deepEqual(store.getTheme(id),
    { id, groupId: group, name: 'Dark mode', description: 'Evenings', scaleMode: 'both', usageRule: '' });
}));

test('a group with themes cannot be deleted', () => withStore((store) => {
  const group = store.createGroup('Grupp');
  store.createTheme(group, { name: 'Light' });
  assert.throws(() => store.deleteGroup(group), /FOREIGN KEY/);
}));

test('names are required', () => withStore((store) => {
  assert.throws(() => store.createGroup('  '), /Namn måste fyllas i/);
}));
