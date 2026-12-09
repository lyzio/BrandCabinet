import { contrast, ROLES, SCALE_MODES, scale } from './color.js';

import { FONT_ROLES } from './fonts.js';

const esc = (value) => String(value).replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const layout = (title, body, admin = false) => `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · BrandCabinet</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header><a class="brand" href="/">BrandCabinet</a><a href="${admin ? '/' : '/admin'}">${admin ? 'Visa sajten' : 'Admin'}</a></header>
<main>${body}</main>
</body>
</html>`;

const themeList = (themes, base) => themes.length
  ? `<ul class="themes">${themes.map((t) => `<li><a href="${base}/${t.id}">
      <span class="id">${t.id}</span><strong>${esc(t.name)}</strong><span>${esc(t.description)}</span></a></li>`).join('')}</ul>`
  : '<p class="muted">Inga teman än.</p>';

const themeFields = (t = {}) => `
  <label>Namn<input name="name" required value="${esc(t.name ?? '')}"></label>
  <label class="grow">Beskrivning<input name="description" value="${esc(t.description ?? '')}"></label>`;

const confirmDelete = (action, label) => `<details class="danger"><summary>${label}</summary>
  <form method="post" action="${action}"><button>Ja, ta bort</button></form></details>`;

const swatches = (colors, mode) => colors.length
  ? colors.map((c) => `<div class="color"><h3>${esc(c.label)}</h3><ul class="scale">${scale(c.hex, mode).map((s) => `<li>
      <i style="background:${s.hex}"></i><span>${s.step === 0 ? 'Grund' : `${s.step > 0 ? '+' : '−'}${Math.abs(s.step)} %`}</span><code>${s.hex}</code></li>`).join('')}</ul></div>`).join('')
  : '<p class="muted">Inga färger än.</p>';

const hexField = (name, value, label) => `<span class="hex">
  <input type="color" value="${/^#[0-9a-f]{6}$/i.test(value) ? value : '#FFFFFF'}" aria-label="Färgväljare för ${esc(label)}">
  <input name="${name}" value="${esc(value)}" placeholder="#RRGGBB" aria-label="Färgkod för ${esc(label)}" maxlength="7"></span>`;

const suggestionPanel = (base, { draft, dark, primary, values }) => `<section class="panel" id="forslag">
  <h2>Förslag utifrån ${primary}, ${dark ? 'mörk' : 'ljus'} bakgrund</h2>
  <p class="muted">Bocka i det du vill spara. Primär sparas också. Tomma fält är förbockade.</p>
  <form method="post" action="${base}/forslag/spara">
    <input type="hidden" name="primary" value="${primary}">
    <div class="fields">${Object.entries(values).map(([role, hex]) => `<label class="pick">
      <input type="checkbox" name="pick" value="${role}"${draft[role].trim() ? '' : ' checked'}>
      <i style="background:${hex}"></i><span>${ROLES[role]}<br><code>${hex}</code>${role === 'background' ? ''
        : `<br><small>kontrast ${contrast(hex, values.background).toFixed(1).replace('.', ',')}:1</small>`}</span>
      <input type="hidden" name="${role}" value="${hex}"></label>`).join('')}</div>
    <div class="row"><button>Spara valda</button><a href="${base}">Avbryt</a></div>
  </form></section>`;

const colorForms = (theme, colors, suggestion) => {
  const base = `/admin/tema/${theme.id}`;
  const own = colors.filter((c) => !c.role);
  return `<section><h2>Färger</h2>
  <form method="post" action="${base}/farger">
    <div class="fields">${Object.entries(ROLES).map(([role, label]) =>
      `<div><span>${label}</span>${hexField(role, suggestion?.draft[role] ?? colors.find((c) => c.role === role)?.hex ?? '', label)}</div>`).join('')}</div>
    <fieldset><legend>Skalan går</legend>${Object.entries(SCALE_MODES).map(([value, label]) =>
      `<label class="radio"><input type="radio" name="scaleMode" value="${value}"${theme.scaleMode === value ? ' checked' : ''}>${label}</label>`).join('')}</fieldset>
    <div class="row"><button>Spara färger</button></div>
    <div class="row suggest"><button class="quiet" formaction="${base}/forslag">Föreslå passande färger</button>
      <label class="radio"><input type="radio" name="suggestFor" value="light"${suggestion?.dark ? '' : ' checked'}>Ljus bakgrund</label>
      <label class="radio"><input type="radio" name="suggestFor" value="dark"${suggestion?.dark ? ' checked' : ''}>Mörk bakgrund</label></div>
  </form></section>
  ${suggestion ? suggestionPanel(base, suggestion) : ''}
  <section><h2>Egna färger</h2>
  ${own.map((c) => `<form class="row" method="post" action="${base}/egna/${c.id}">
    <label class="grow">Rubrik<input name="label" required value="${esc(c.label)}"></label>
    ${hexField('hex', c.hex, c.label)}<button>Spara</button>
    <button class="quiet" formaction="${base}/egna/${c.id}/ta-bort" formnovalidate>Ta bort</button></form>`).join('')}
  <form class="row" method="post" action="${base}/egna">
    <label class="grow">Rubrik, till exempel Länkar eller Ramar<input name="label" required></label>
    ${hexField('hex', '', 'ny färg')}<button>Lägg till</button></form></section>
  <section><h2>Skalor</h2>${swatches(colors, theme.scaleMode)}</section>`;
};

const fontList = (fonts) => fonts.length
  ? `<ul class="fontlist">${fonts.map((f) => `<li><span class="muted">${esc(f.label)}</span><strong>${esc(f.name)}</strong>
      ${f.url ? `<a href="${esc(f.url)}" rel="noreferrer">${esc(f.url)}</a>` : '<span></span>'}</li>`).join('')}</ul>`
  : '<p class="muted">Inga fonter än.</p>';

const nameAndUrl = (nameField, urlField, font = {}) => `
  <label>Fontnamn<input name="${nameField}" value="${esc(font.name ?? '')}"></label>
  <label class="grow">Länk<input name="${urlField}" type="url" value="${esc(font.url ?? '')}" placeholder="https://"></label>`;

const fontForms = (theme, fonts) => {
  const base = `/admin/tema/${theme.id}`;
  return `<section><h2>Fonter</h2>
  <form method="post" action="${base}/fonter">
    ${Object.entries(FONT_ROLES).map(([role, label]) => `<div class="row"><span class="role">${label}</span>${
      nameAndUrl(`${role}Name`, `${role}Url`, fonts.find((f) => f.role === role))}</div>`).join('')}
    <div class="row"><button>Spara fonter</button></div>
  </form></section>
  <section><h2>Egna fonter</h2>
  ${fonts.filter((f) => !f.role).map((f) => `<form class="row" method="post" action="${base}/egna-fonter/${f.id}">
    <label>Rubrik<input name="label" required value="${esc(f.label)}"></label>${nameAndUrl('name', 'url', f)}
    <button>Spara</button>
    <button class="quiet" formaction="${base}/egna-fonter/${f.id}/ta-bort" formnovalidate>Ta bort</button></form>`).join('')}
  <form class="row" method="post" action="${base}/egna-fonter">
    <label>Rubrik, till exempel Kod<input name="label" required></label>${nameAndUrl('name', 'url')}
    <button>Lägg till</button></form></section>`;
};

const iconList = (icons) => icons.length
  ? `<ul class="fontlist">${icons.map((i) => `<li><strong>${esc(i.name)}</strong>
      <a class="wide" href="${esc(i.url)}" rel="noreferrer">${esc(i.url)}</a></li>`).join('')}</ul>`
  : '<p class="muted">Inga ikonlänkar än.</p>';

const ruleForm = (theme) => `<section><h2>Användningsregel</h2>
  <form method="post" action="/admin/tema/${theme.id}/regel">
    <label>Så ska temat användas, till exempel ”accentfärgen bara på knappar”
      <textarea name="usageRule" rows="4">${esc(theme.usageRule)}</textarea></label>
    <div class="row"><button>Spara regel</button></div></form></section>`;

const iconForms = (theme, icons) => {
  const base = `/admin/tema/${theme.id}/ikoner`;
  const fields = (icon = {}) => `<label>Namn<input name="name" required value="${esc(icon.name ?? '')}"></label>
    <label class="grow">Länk<input name="url" type="url" required value="${esc(icon.url ?? '')}" placeholder="https://"></label>`;
  return `<section><h2>Ikonlänkar</h2>
  ${icons.map((i) => `<form class="row" method="post" action="${base}/${i.id}">${fields(i)}<button>Spara</button>
    <button class="quiet" formaction="${base}/${i.id}/ta-bort" formnovalidate>Ta bort</button></form>`).join('')}
  <form class="row" method="post" action="${base}">${fields()}<button>Lägg till</button></form></section>`;
};

export const homePage = (groups) => layout('Teman', `<h1>Teman</h1>
  ${groups.length ? groups.map((g) => `<section><h2>${esc(g.name)}</h2>${themeList(g.themes, '/tema')}</section>`).join('')
    : '<p class="muted">Inget upplagt än. Börja i Admin.</p>'}`);

export const themePage = (theme, group, { colors, fonts, icons }) => layout(theme.name, `
  <p class="muted">${esc(group.name)} · ${theme.id}</p>
  <h1>${esc(theme.name)}</h1>
  <p>${esc(theme.description)}</p>
  <p><a href="/api/teman/${theme.id}">JSON för Claude</a></p>
  <section><h2>Färger</h2>${swatches(colors, theme.scaleMode)}</section>
  <section><h2>Fonter</h2>${fontList(fonts)}</section>
  <section><h2>Ikonlänkar</h2>${iconList(icons)}</section>
  ${theme.usageRule ? `<section><h2>Användningsregel</h2><p class="rule">${esc(theme.usageRule)}</p></section>` : ''}`);

export const adminPage = (groups) => layout('Admin', `<h1>Admin</h1>
  <form class="row" method="post" action="/admin/grupper">
    <label class="grow">Nytt projekt eller ny grupp<input name="name" required></label>
    <button>Skapa grupp</button>
  </form>
  ${groups.map((g) => `<section>
    <h2>${esc(g.name)}</h2>
    ${themeList(g.themes, '/admin/tema')}
    <form class="row" method="post" action="/admin/grupper/${g.id}/teman">${themeFields()}<button>Nytt tema</button></form>
    <details><summary>Byt namn på gruppen</summary>
      <form class="row" method="post" action="/admin/grupper/${g.id}">
        <label>Namn<input name="name" required value="${esc(g.name)}"></label><button>Spara</button>
      </form></details>
    ${g.themes.length ? '' : confirmDelete(`/admin/grupper/${g.id}/ta-bort`, 'Ta bort gruppen')}
  </section>`).join('')}`, true);

export const editThemePage = (theme, group, { colors, fonts, icons }, suggestion) => layout(theme.name, `
  <p class="muted"><a href="/admin">Admin</a> · ${esc(group.name)} · ${theme.id}</p>
  <h1>${esc(theme.name)}</h1>
  <form class="row" method="post" action="/admin/tema/${theme.id}">${themeFields(theme)}<button>Spara</button></form>
  ${colorForms(theme, colors, suggestion)}
  ${fontForms(theme, fonts)}
  ${iconForms(theme, icons)}
  ${ruleForm(theme)}
  <section>${confirmDelete(`/admin/tema/${theme.id}/ta-bort`, 'Ta bort temat')}</section>
  <script src="/admin.js" defer></script>`, true);

export const messagePage = (message) => layout(message, `<h1>${esc(message)}</h1><p><a href="/">Till startsidan</a></p>`);
