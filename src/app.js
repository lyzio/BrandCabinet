import express from 'express';
import { fileURLToPath } from 'node:url';
import { InputError, normalizeHex, ROLES, scale, suggest } from './color.js';
import { createStore } from './store.js';
import { adminGuard } from './auth.js';
import { createFontSearch } from './fontsearch.js';
import { FONT_ROLES } from './fonts.js';
import { parseTheme } from './importer.js';
import { readabilityOf } from './readability.js';
import { themeCss } from './css.js';
import { resolveTypography } from './typography.js';
import * as views from './views.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export function createApp(db, { adminPassword = '', adminAuth = '', fontSearch = createFontSearch() } = {}) {
  const app = express();
  app.set('case sensitive routing', true);
  app.set('trust proxy', 1); // one reverse proxy in front: use the visitor's address from it
  const store = createStore(db);

  app.use(express.static(path('../public')));
  app.use('/fonts', express.static(path('../node_modules/@fontsource/inter/files')));

  app.get('/health', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ ok: true });
  });

  const groupsWithThemes = () =>
    store.listGroups().map((g) => ({ ...g, themes: store.listThemes(g.id) }));
  const notFound = (res) => res.status(404).send(views.messagePage('Sidan finns inte'));

  // Loads the theme and its group, or answers 404.
  const withTheme = (handler) => (req, res) => {
    const theme = store.getTheme(req.params.id);
    if (!theme) return notFound(res);
    return handler(req, res, theme, store.getGroup(theme.groupId));
  };
  const withGroup = (handler) => (req, res) => {
    const group = store.getGroup(Number(req.params.id));
    if (!group) return notFound(res);
    return handler(req, res, group);
  };

  app.get('/', (req, res) => res.send(views.homePage(groupsWithThemes())));
  app.get('/format', (req, res) => res.send(views.formatPage()));
  app.get('/tema/:id', withTheme((req, res, theme, group) => res.send(views.themePage(theme, group, contentOf(theme.id)))));

  // Open, read-only JSON for Claude and other readers.
  const asJson = (theme) => {
    const { colors, fonts, icons, logos, typography } = contentOf(theme.id);
    return {
      id: theme.id,
      name: theme.name,
      description: theme.description,
      group: store.getGroup(theme.groupId).name,
      usageRule: theme.usageRule,
      scaleMode: theme.scaleMode,
      colors: colors.map(({ role, label, hex }) => ({
        role, label, hex, readability: readabilityOf({ role, hex }, colors), scale: scale(hex, theme.scaleMode),
      })),
      fonts: fonts.map(({ role, label, name, url }) => ({ role, label, name, url })),
      logos: logos.map(({ kind, name, url, usageRule }) => ({ kind, name, url, usageRule })),
      typography: resolveTypography(typography, colors),
      icons: icons.map(({ name, url }) => ({ name, url })),
    };
  };
  app.get('/api/teman', (req, res) => res.json(groupsWithThemes().flatMap((g) => g.themes.map(
    (t) => ({ id: t.id, group: g.name, name: t.name, description: t.description, url: `/api/teman/${t.id}` })))));
  app.get('/api/teman/:id', (req, res) => {
    const theme = store.getTheme(req.params.id);
    if (!theme) return res.status(404).json({ error: 'Theme not found' });
    res.json(asJson(theme));
  });

  app.get('/api/teman/:id/css', (req, res) => {
    const theme = store.getTheme(req.params.id);
    if (!theme) return res.status(404).json({ error: 'Theme not found' });
    res.type('text/css').send(themeCss(theme, contentOf(theme.id)));
  });

  // Everything that changes data lives under /admin, which Caddy puts behind Authelia.
  const admin = express.Router({ caseSensitive: true });
  admin.use(adminGuard({ password: adminPassword, proxy: adminAuth === 'proxy' }));
  admin.use(express.urlencoded({ extended: false }));
  admin.use((req, res, next) => {
    // Refuse form posts sent from other sites, including sibling subdomains.
    const site = req.get('sec-fetch-site');
    if (req.method === 'POST' && site && site !== 'same-origin') return res.sendStatus(403);
    req.body ??= {};
    next();
  });

  admin.get('/', (req, res) => res.send(views.adminPage(groupsWithThemes())));

  admin.get('/importera', (req, res) => res.send(views.importPage(groupsWithThemes())));
  admin.post('/importera', (req, res) => {
    const form = { text: String(req.body.text ?? ''), target: String(req.body.target ?? '') };
    const again = (error) => res.status(400).send(views.importPage(groupsWithThemes(), { ...form, error }));
    let data;
    try {
      data = parseTheme(form.text);
    } catch (error) {
      if (error instanceof InputError) return again(error.message);
      throw error;
    }
    const [kind, id] = form.target.split(':');
    if (kind === 'group' && store.getGroup(Number(id))) {
      return res.redirect(303, `/admin/tema/${store.importTheme(data, { groupId: Number(id) })}`);
    }
    const theme = kind === 'theme' && store.getTheme(id);
    if (!theme) return again('Välj var temat ska läggas');
    // Replacing is destructive, so it takes a second, explicit step.
    if (req.body.confirm !== 'yes') return res.send(views.confirmReplacePage(theme, data, form));
    store.importTheme(data, { replaceId: theme.id });
    return res.redirect(303, `/admin/tema/${theme.id}`);
  });
  admin.post('/grupper', (req, res) => {
    store.createGroup(req.body.name);
    res.redirect(303, '/admin');
  });
  admin.post('/grupper/:id', withGroup((req, res, group) => {
    store.renameGroup(group.id, req.body.name);
    res.redirect(303, '/admin');
  }));
  admin.post('/grupper/:id/ta-bort', withGroup((req, res, group) => {
    if (store.listThemes(group.id).length) {
      return res.status(409).send(views.messagePage('Gruppen har teman och kan inte tas bort'));
    }
    store.deleteGroup(group.id);
    res.redirect(303, '/admin');
  }));
  admin.post('/grupper/:id/teman', withGroup((req, res, group) => {
    store.createTheme(group.id, req.body);
    res.redirect(303, '/admin');
  }));
  admin.get('/tema/:id', withTheme((req, res, theme, group) => res.send(views.editThemePage(theme, group, contentOf(theme.id)))));
  admin.post('/tema/:id', withTheme((req, res, theme) => {
    store.updateTheme(theme.id, req.body);
    res.redirect(303, `/admin/tema/${theme.id}`);
  }));
  admin.post('/tema/:id/ta-bort', withTheme((req, res, theme) => {
    store.deleteTheme(theme.id);
    res.redirect(303, '/admin');
  }));
  const back = (res, theme) => res.redirect(303, `/admin/tema/${theme.id}`);
  admin.post('/tema/:id/farger', withTheme((req, res, theme) => {
    store.saveFixedColors(theme.id, req.body.scaleMode, req.body);
    back(res, theme);
  }));
  // Shows suggestions without saving anything.
  admin.post('/tema/:id/forslag', withTheme((req, res, theme, group) => {
    if (!String(req.body.primary ?? '').trim()) throw new InputError('Fyll i Primär först');
    const primary = normalizeHex(req.body.primary);
    const dark = req.body.suggestFor === 'dark';
    const draft = Object.fromEntries(Object.keys(ROLES).map((r) => [r, String(req.body[r] ?? '')]));
    const draftTheme = { ...theme, scaleMode: req.body.scaleMode ?? theme.scaleMode };
    res.send(views.editThemePage(draftTheme, group, contentOf(theme.id),
      { draft, dark, primary, values: suggest(primary, dark) }));
  }));
  admin.post('/tema/:id/forslag/spara', withTheme((req, res, theme) => {
    // The primary color the suggestions came from is saved with them.
    const picked = [req.body.pick ?? []].flat();
    store.saveSuggested(theme.id, ['primary', ...picked], req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna', withTheme((req, res, theme) => {
    store.addOwnColor(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna/:colorId', withTheme((req, res, theme) => {
    store.updateOwnColor(theme.id, Number(req.params.colorId), req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna/:colorId/ta-bort', withTheme((req, res, theme) => {
    store.deleteOwnColor(theme.id, Number(req.params.colorId));
    back(res, theme);
  }));
  admin.post('/tema/:id/fonter', withTheme((req, res, theme) => {
    store.saveFixedFonts(theme.id, req.body);
    back(res, theme);
  }));
  admin.get('/tema/:id/fontsok', withTheme(async (req, res, theme) => {
    const query = String(req.query.q ?? '');
    const includeGoogle = req.query.google === '1';
    const found = await fontSearch(query, { includeGoogle });
    res.send(views.fontSearchPage(theme, { query, includeGoogle, ...found }));
  }));
  // Adds a search result to the theme: as heading, body text or a font with its own label.
  admin.post('/tema/:id/fontsok', withTheme((req, res, theme) => {
    const role = String(req.body.role ?? '');
    if (Object.hasOwn(FONT_ROLES, role)) store.setFixedFont(theme.id, role, req.body);
    else store.addOwnFont(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna-fonter', withTheme((req, res, theme) => {
    store.addOwnFont(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna-fonter/:fontId', withTheme((req, res, theme) => {
    store.updateOwnFont(theme.id, Number(req.params.fontId), req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/egna-fonter/:fontId/ta-bort', withTheme((req, res, theme) => {
    store.deleteOwnFont(theme.id, Number(req.params.fontId));
    back(res, theme);
  }));
  admin.post('/tema/:id/regel', withTheme((req, res, theme) => {
    store.saveUsageRule(theme.id, req.body.usageRule);
    back(res, theme);
  }));
  admin.post('/tema/:id/ikoner', withTheme((req, res, theme) => {
    store.addIcon(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/ikoner/:iconId', withTheme((req, res, theme) => {
    store.updateIcon(theme.id, Number(req.params.iconId), req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/ikoner/:iconId/ta-bort', withTheme((req, res, theme) => {
    store.deleteIcon(theme.id, Number(req.params.iconId));
    back(res, theme);
  }));
  admin.post('/tema/:id/duplicera', withTheme((req, res, theme) => {
    res.redirect(303, `/admin/tema/${store.duplicateTheme(theme.id, req.body.name)}`);
  }));
  admin.post('/tema/:id/typografi', withTheme((req, res, theme) => {
    store.saveTypography(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/logotyper', withTheme((req, res, theme) => {
    store.addLogo(theme.id, req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/logotyper/:logoId', withTheme((req, res, theme) => {
    store.updateLogo(theme.id, Number(req.params.logoId), req.body);
    back(res, theme);
  }));
  admin.post('/tema/:id/logotyper/:logoId/ta-bort', withTheme((req, res, theme) => {
    store.deleteLogo(theme.id, Number(req.params.logoId));
    back(res, theme);
  }));
  app.use('/admin', admin);

  // Everything one theme page shows besides the theme itself.
  function contentOf(id) {
    return {
      colors: store.colorsOf(id), fonts: store.fontsOf(id), icons: store.iconsOf(id),
      logos: store.logosOf(id), typography: store.typographyOf(id),
    };
  }

  app.use((req, res) => notFound(res));
  app.use((error, req, res, next) => {
    if (error instanceof InputError) {
      return res.status(400).send(views.messagePage(error.message));
    }
    console.error(error);
    res.status(500).send(views.messagePage('Något gick fel'));
  });

  return app;
}
