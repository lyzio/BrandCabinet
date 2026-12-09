import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// AUTOINCREMENT: an ID is never reused, even after a delete.
const schema = `
  CREATE TABLE IF NOT EXISTS groups (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS themes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id    INTEGER NOT NULL REFERENCES groups(id),
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    scale_mode  TEXT NOT NULL DEFAULT 'both',
    usage_rule  TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS icons (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    theme_id INTEGER NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    name     TEXT NOT NULL,
    url      TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS colors (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    theme_id INTEGER NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    role     TEXT,           -- fixed role, NULL for a color of your own
    label    TEXT NOT NULL,  -- heading shown to the reader
    hex      TEXT NOT NULL,
    UNIQUE (theme_id, role)
  );
  CREATE TABLE IF NOT EXISTS fonts (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    theme_id INTEGER NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    role     TEXT,
    label    TEXT NOT NULL,
    name     TEXT NOT NULL,
    url      TEXT NOT NULL DEFAULT '',
    UNIQUE (theme_id, role)
  );
`;

export function openDb(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new Database(join(dataDir, 'brandcabinet.db'));
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(schema);
  return db;
}
