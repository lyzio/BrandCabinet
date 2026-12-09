import { InputError, normalizeHex, ROLES, SCALE_MODES } from './color.js';

import { FONT_ROLES, LOGO_KINDS, normalizeUrl } from './fonts.js';
import { LEVELS, parseLevel } from './typography.js';

const themeId = (n) => `T-${String(n).padStart(4, '0')}`;
const themeNumber = (id) => Number(/^T-(\d+)$/.exec(id)?.[1] ?? 0);
const toTheme = (row) => row && {
  id: themeId(row.id), groupId: row.group_id, name: row.name, description: row.description,
  scaleMode: row.scale_mode, usageRule: row.usage_rule,
};

function required(value) {
  const text = String(value ?? '').trim();
  if (!text) throw new InputError('Namn måste fyllas i');
  return text;
}

function requiredUrl(value) {
  const url = normalizeUrl(value);
  if (!url) throw new InputError('Länk måste fyllas i');
  return url;
}

const logoValues = ({ kind, name, url, usageRule }) => {
  if (!Object.hasOwn(LOGO_KINDS, kind)) throw new InputError('Välj logotyp eller favicon');
  return [kind, required(name), requiredUrl(url), String(usageRule ?? '').replaceAll('\r\n', '\n').trim()];
};

export function createStore(db) {
  const typographyOf = (id) => db
    .prepare(`SELECT level, font, weight, size, line_height AS lineHeight, italic, uppercase, indent, color, hover
      FROM typography WHERE theme_id = ?`)
    .all(themeNumber(id))
    .map((r) => ({ ...r, italic: Boolean(r.italic), uppercase: Boolean(r.uppercase) }));
  const insertTypography = (theme, rows) => {
    const insert = db.prepare(`INSERT INTO typography
      (theme_id, level, font, weight, size, line_height, italic, uppercase, indent, color, hover)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of rows) {
      insert.run(theme, r.level, r.font, r.weight, r.size, r.lineHeight,
        Number(r.italic), Number(r.uppercase), r.indent, r.color, r.hover);
    }
  };
  const logosOf = (id) => db
    .prepare('SELECT id, kind, name, url, usage_rule AS usageRule FROM logos WHERE theme_id = ? ORDER BY id')
    .all(themeNumber(id));
  // Typography points at your own colors and fonts by heading, so a new heading has to follow along.
  const renameReference = (theme, columns, from, to) => {
    if (!from || from === to) return;
    for (const column of columns) {
      db.prepare(`UPDATE typography SET ${column} = ? WHERE theme_id = ? AND ${column} = ?`).run(to, theme, from);
    }
  };
  const colorsOf = (id) => db
    .prepare('SELECT id, role, label, hex FROM colors WHERE theme_id = ? ORDER BY id')
    .all(themeNumber(id));
  const getTheme = (id) =>
    toTheme(db.prepare('SELECT * FROM themes WHERE id = ?').get(themeNumber(id)));

  const store = {
    typographyOf,
    logosOf,

    saveTypography: db.transaction((id, values) => {
      const rows = Object.keys(LEVELS).map((level) => parseLevel(level, Object.fromEntries(
        ['font', 'weight', 'size', 'lineHeight', 'italic', 'uppercase', 'indent', 'color', 'hover']
          .map((field) => [field, values[`${level}_${field}`]]))));
      db.prepare('DELETE FROM typography WHERE theme_id = ?').run(themeNumber(id));
      insertTypography(themeNumber(id), rows);
    }),

    addLogo(id, values) {
      db.prepare('INSERT INTO logos (theme_id, kind, name, url, usage_rule) VALUES (?, ?, ?, ?, ?)')
        .run(themeNumber(id), ...logoValues(values));
    },

    updateLogo(id, logoId, values) {
      db.prepare('UPDATE logos SET kind = ?, name = ?, url = ?, usage_rule = ? WHERE id = ? AND theme_id = ?')
        .run(...logoValues(values), logoId, themeNumber(id));
    },

    deleteLogo(id, logoId) {
      db.prepare('DELETE FROM logos WHERE id = ? AND theme_id = ?').run(logoId, themeNumber(id));
    },

    // A copy of everything in the theme, in the same group, with a new ID.
    duplicateTheme(id, name) {
      const theme = getTheme(id);
      return store.importTheme({
        ...theme,
        name: required(name),
        colors: colorsOf(id),
        fonts: store.fontsOf(id),
        icons: store.iconsOf(id),
        logos: logosOf(id),
        typography: typographyOf(id),
      }, { groupId: theme.groupId });
    },

    listGroups: () => db.prepare('SELECT id, name FROM groups ORDER BY name').all(),

    getGroup: (id) => db.prepare('SELECT id, name FROM groups WHERE id = ?').get(id),

    createGroup(name) {
      const info = db.prepare('INSERT INTO groups (name) VALUES (?)').run(required(name));
      return Number(info.lastInsertRowid);
    },

    renameGroup(id, name) {
      db.prepare('UPDATE groups SET name = ? WHERE id = ?').run(required(name), id);
    },

    // Fails while the group still has themes (foreign key), so nothing is lost by accident.
    deleteGroup(id) {
      db.prepare('DELETE FROM groups WHERE id = ?').run(id);
    },

    listThemes: (groupId) =>
      db.prepare('SELECT * FROM themes WHERE group_id = ? ORDER BY name').all(groupId).map(toTheme),

    getTheme,
    colorsOf,

    // Saves the scale choice and the fixed roles together. An empty field removes that color.
    saveFixedColors: db.transaction((id, scaleMode, values) => {
      if (!Object.hasOwn(SCALE_MODES, scaleMode)) throw new InputError('Ogiltigt val för skalan');
      const theme = themeNumber(id);
      db.prepare('UPDATE themes SET scale_mode = ? WHERE id = ?').run(scaleMode, theme);
      for (const [role, label] of Object.entries(ROLES)) {
        if (!String(values[role] ?? '').trim()) {
          db.prepare('DELETE FROM colors WHERE theme_id = ? AND role = ?').run(theme, role);
        } else {
          db.prepare(`INSERT INTO colors (theme_id, role, label, hex) VALUES (?, ?, ?, ?)
            ON CONFLICT (theme_id, role) DO UPDATE SET hex = excluded.hex`)
            .run(theme, role, label, normalizeHex(values[role]));
        }
      }
    }),

    // Saves only the suggestions that were ticked; other colors are left as they are.
    saveSuggested: db.transaction((id, roles, values) => {
      for (const role of roles.filter((r) => Object.hasOwn(ROLES, r))) {
        db.prepare(`INSERT INTO colors (theme_id, role, label, hex) VALUES (?, ?, ?, ?)
          ON CONFLICT (theme_id, role) DO UPDATE SET hex = excluded.hex`)
          .run(themeNumber(id), role, ROLES[role], normalizeHex(values[role]));
      }
    }),

    fontsOf: (id) => db
      .prepare('SELECT id, role, label, name, url FROM fonts WHERE theme_id = ? ORDER BY id')
      .all(themeNumber(id)),

    // An empty name and link removes the font for that role.
    saveFixedFonts: db.transaction((id, values) => {
      for (const [role, label] of Object.entries(FONT_ROLES)) {
        const name = String(values[`${role}Name`] ?? '').trim();
        const url = normalizeUrl(values[`${role}Url`]);
        if (!name && !url) {
          db.prepare('DELETE FROM fonts WHERE theme_id = ? AND role = ?').run(themeNumber(id), role);
        } else {
          db.prepare(`INSERT INTO fonts (theme_id, role, label, name, url) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (theme_id, role) DO UPDATE SET name = excluded.name, url = excluded.url`)
            .run(themeNumber(id), role, label, required(name), url);
        }
      }
    }),

    setFixedFont(id, role, { name, url }) {
      db.prepare(`INSERT INTO fonts (theme_id, role, label, name, url) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (theme_id, role) DO UPDATE SET name = excluded.name, url = excluded.url`)
        .run(themeNumber(id), role, FONT_ROLES[role], required(name), normalizeUrl(url));
    },

    addOwnFont(id, { label, name, url }) {
      db.prepare('INSERT INTO fonts (theme_id, label, name, url) VALUES (?, ?, ?, ?)')
        .run(themeNumber(id), required(label), required(name), normalizeUrl(url));
    },

    updateOwnFont(id, fontId, { label, name, url }) {
      const before = db.prepare('SELECT label FROM fonts WHERE id = ? AND theme_id = ? AND role IS NULL')
        .get(fontId, themeNumber(id))?.label;
      db.prepare('UPDATE fonts SET label = ?, name = ?, url = ? WHERE id = ? AND theme_id = ? AND role IS NULL')
        .run(required(label), required(name), normalizeUrl(url), fontId, themeNumber(id));
      renameReference(themeNumber(id), ['font'], before, required(label));
    },

    deleteOwnFont(id, fontId) {
      db.prepare('DELETE FROM fonts WHERE id = ? AND theme_id = ? AND role IS NULL')
        .run(fontId, themeNumber(id));
    },

    saveUsageRule(id, text) {
      db.prepare('UPDATE themes SET usage_rule = ? WHERE id = ?')
        .run(String(text ?? '').replaceAll('\r\n', '\n').trim(), themeNumber(id));
    },

    iconsOf: (id) => db
      .prepare('SELECT id, name, url FROM icons WHERE theme_id = ? ORDER BY id')
      .all(themeNumber(id)),

    addIcon(id, { name, url }) {
      db.prepare('INSERT INTO icons (theme_id, name, url) VALUES (?, ?, ?)')
        .run(themeNumber(id), required(name), requiredUrl(url));
    },

    updateIcon(id, iconId, { name, url }) {
      db.prepare('UPDATE icons SET name = ?, url = ? WHERE id = ? AND theme_id = ?')
        .run(required(name), requiredUrl(url), iconId, themeNumber(id));
    },

    deleteIcon(id, iconId) {
      db.prepare('DELETE FROM icons WHERE id = ? AND theme_id = ?').run(iconId, themeNumber(id));
    },

    // Creates a theme from an imported one, or replaces the content of an existing theme (same ID).
    importTheme: db.transaction((data, { groupId, replaceId }) => {
      let theme = themeNumber(replaceId);
      if (replaceId) {
        db.prepare('UPDATE themes SET name = ?, description = ? WHERE id = ?')
          .run(data.name, data.description, theme);
        for (const table of ['colors', 'fonts', 'icons', 'logos', 'typography']) {
          db.prepare(`DELETE FROM ${table} WHERE theme_id = ?`).run(theme);
        }
      } else {
        theme = db.prepare('INSERT INTO themes (group_id, name, description) VALUES (?, ?, ?)')
          .run(groupId, data.name, data.description).lastInsertRowid;
      }
      db.prepare('UPDATE themes SET scale_mode = ?, usage_rule = ? WHERE id = ?')
        .run(data.scaleMode, data.usageRule, theme);
      const color = db.prepare('INSERT INTO colors (theme_id, role, label, hex) VALUES (?, ?, ?, ?)');
      for (const c of data.colors) color.run(theme, c.role, c.label, c.hex);
      const font = db.prepare('INSERT INTO fonts (theme_id, role, label, name, url) VALUES (?, ?, ?, ?, ?)');
      for (const f of data.fonts) font.run(theme, f.role, f.label, f.name, f.url);
      const icon = db.prepare('INSERT INTO icons (theme_id, name, url) VALUES (?, ?, ?)');
      for (const i of data.icons) icon.run(theme, i.name, i.url);
      const logo = db.prepare('INSERT INTO logos (theme_id, kind, name, url, usage_rule) VALUES (?, ?, ?, ?, ?)');
      for (const l of data.logos ?? []) logo.run(theme, l.kind, l.name, l.url, l.usageRule);
      insertTypography(theme, data.typography ?? []);
      return themeId(theme);
    }),

    addOwnColor(id, { label, hex }) {
      db.prepare('INSERT INTO colors (theme_id, label, hex) VALUES (?, ?, ?)')
        .run(themeNumber(id), required(label), normalizeHex(hex));
    },

    updateOwnColor(id, colorId, { label, hex }) {
      const before = db.prepare('SELECT label FROM colors WHERE id = ? AND theme_id = ? AND role IS NULL')
        .get(colorId, themeNumber(id))?.label;
      db.prepare('UPDATE colors SET label = ?, hex = ? WHERE id = ? AND theme_id = ? AND role IS NULL')
        .run(required(label), normalizeHex(hex), colorId, themeNumber(id));
      renameReference(themeNumber(id), ['color', 'hover'], before, required(label));
    },

    deleteOwnColor(id, colorId) {
      db.prepare('DELETE FROM colors WHERE id = ? AND theme_id = ? AND role IS NULL')
        .run(colorId, themeNumber(id));
    },

    createTheme(groupId, { name, description = '' }) {
      const info = db
        .prepare('INSERT INTO themes (group_id, name, description) VALUES (?, ?, ?)')
        .run(groupId, required(name), description.trim());
      return getTheme(themeId(info.lastInsertRowid));
    },

    updateTheme(id, { name, description = '' }) {
      db.prepare('UPDATE themes SET name = ?, description = ? WHERE id = ?')
        .run(required(name), description.trim(), themeNumber(id));
      return getTheme(id);
    },

    deleteTheme(id) {
      db.prepare('DELETE FROM themes WHERE id = ?').run(themeNumber(id));
    },
  };
  return store;
}
