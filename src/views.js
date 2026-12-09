import { cmyk, contrast, rgb, ROLES, SCALE_MODES, scale } from './color.js';

import { FONT_ROLES, LOGO_KINDS } from './fonts.js';
import { LEVELS, resolveTypography, WEIGHTS } from './typography.js';
import { EXAMPLE, PROMPT } from './format.js';
import { fontLoading, preview, readability } from './preview.js';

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

const code = (shown, value, label) =>
  `<button type="button" class="code" data-value="${value}" title="Kopiera ${label}"><small>${label}</small> ${shown}</button>`;

const shade = ({ step, hex }) => {
  const [r, g, b] = rgb(hex);
  const [c, m, y, k] = cmyk(hex);
  return `<li><button type="button" class="swatch" data-value="${hex}" title="Kopiera ${hex}" aria-label="Kopiera ${hex}">
    <i style="background:${hex}"></i></button>
    <span>${step === 0 ? 'Grund' : `${step > 0 ? '+' : '−'}${Math.abs(step)} %`}</span>
    ${code(hex, hex, 'HEX')}
    ${code(`${r}, ${g}, ${b}`, `rgb(${r}, ${g}, ${b})`, 'RGB')}
    ${code(`${c}, ${m}, ${y}, ${k}`, `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`, 'CMYK')}</li>`;
};

const swatches = (colors, mode) => colors.length
  ? `${colors.map((c) => `<div class="color"><h3>${esc(c.label)}</h3><ul class="scale">${
    scale(c.hex, mode).map(shade).join('')}</ul></div>`).join('')}
    <p class="muted">CMYK är ungefärliga värden, uträknade utan tryckprofil.</p>
    <p class="muted" role="status" id="copied">Klicka på en färg eller en kod för att kopiera.</p>
    <script src="/copy.js" defer></script>`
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

const fontList = (fonts) => {
  if (!fonts.length) return '<p class="muted">Inga fonter än.</p>';
  const { head, shown } = fontLoading(fonts);
  return `${head}<ul class="fontlist">${fonts.map((f) => `<li><span class="muted">${esc(f.label)}</span><strong>${esc(f.name)}</strong>
      ${f.url ? `<a href="${esc(f.url)}" rel="noreferrer">${esc(f.url)}</a>` : '<span></span>'}
      ${shown.has(f.id)
    ? `<p class="specimen" style="font-family:${esc(shown.get(f.id))}">Aa Bb Cc Åå Ää Öö 0123456789<br>Flygande bäckasiner söka hwila på mjuka tuvor.</p>`
    : '<p class="specimen muted">Kan inte visa fonten utifrån den här länken.</p>'}</li>`).join('')}</ul>`;
};

const nameAndUrl = (nameField, urlField, font = {}) => `
  <label>Fontnamn<input name="${nameField}" value="${esc(font.name ?? '')}"></label>
  <label class="grow">Länk<input name="${urlField}" type="url" value="${esc(font.url ?? '')}" placeholder="https://"></label>`;

const fontForms = (theme, fonts) => {
  const base = `/admin/tema/${theme.id}`;
  return `<section><h2>Fonter</h2>
  <p><a href="/admin/tema/${theme.id}/fontsok">Sök font på Fontshare och Fontsource</a></p>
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

const logoList = (logos) => logos.length
  ? `<ul class="fontlist">${logos.map((l) => `<li><span class="muted">${LOGO_KINDS[l.kind]}</span><strong>${esc(l.name)}</strong>
      <a href="${esc(l.url)}" rel="noreferrer">${esc(l.url)}</a>
      ${l.usageRule ? `<p class="rule logorule">${esc(l.usageRule)}</p>` : ''}</li>`).join('')}</ul>`
  : '<p class="muted">Inga logotyper än.</p>';

const logoForms = (theme, logos) => {
  const base = `/admin/tema/${theme.id}/logotyper`;
  const fields = (logo = {}) => `<label>Typ<select name="kind">${Object.entries(LOGO_KINDS).map(([value, label]) =>
    `<option value="${value}"${logo.kind === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    <label>Namn<input name="name" required value="${esc(logo.name ?? '')}"></label>
    <label class="grow">Länk<input name="url" type="url" required value="${esc(logo.url ?? '')}" placeholder="https://"></label>
    <label class="full">Användningsregel<input name="usageRule" value="${esc(logo.usageRule ?? '')}"></label>`;
  return `<section><h2>Logotyper och favicon</h2>
  ${logos.map((l) => `<form class="row block" method="post" action="${base}/${l.id}">${fields(l)}<button>Spara</button>
    <button class="quiet" formaction="${base}/${l.id}/ta-bort" formnovalidate>Ta bort</button></form>`).join('')}
  <form class="row block" method="post" action="${base}">${fields()}<button>Lägg till</button></form></section>`;
};

// One closed box per level, so only the level you work on takes up space.
const typographyForm = (theme, colors, fonts, typography) => {
  const options = (entries, selected) => entries.map(([value, label]) =>
    `<option value="${esc(value)}"${String(value) === String(selected) ? ' selected' : ''}>${esc(label)}</option>`).join('');
  // Fixed roles can be chosen before they are filled in; your own entries by their heading.
  const choices = (roles, items) => [...Object.entries(roles),
    ...items.filter((i) => !i.role).map((i) => [i.label, i.label])];
  const colorChoices = choices(ROLES, colors);
  const fontChoices = choices(FONT_ROLES, fonts);
  const number = (name, label, value, step, min, max) =>
    `<label>${label}<input class="number" type="number" name="${name}" value="${value}" step="${step}" min="${min}" max="${max}"></label>`;
  const check = (name, label, on) =>
    `<label class="radio"><input type="checkbox" name="${name}"${on ? ' checked' : ''}>${label}</label>`;

  return `<section><h2>Typografi</h2>
  <form method="post" action="/admin/tema/${theme.id}/typografi">
    ${resolveTypography(typography, colors).map((l) => `<details class="level"><summary>${LEVELS[l.level]}</summary>
      <div class="row">
        <label>Typsnitt<select name="${l.level}_font">${options(fontChoices, l.font)}</select></label>
        <label>Vikt<select name="${l.level}_weight">${options(WEIGHTS.map((w) => [w, w]), l.weight)}</select></label>
        ${number(`${l.level}_size`, 'Storlek (px)', l.size, 'any', 8, 200)}
        ${number(`${l.level}_lineHeight`, 'Radhöjd', l.lineHeight, 'any', 0.8, 3)}
        ${number(`${l.level}_indent`, 'Indrag (px)', l.indent, 'any', 0, 200)}
        ${check(`${l.level}_italic`, 'Kursiv', l.italic)}
        ${check(`${l.level}_uppercase`, 'Versaler', l.uppercase)}
        <label>Färg<select name="${l.level}_color">${options(colorChoices, l.color)}</select></label>
        <label>Hoverfärg<select name="${l.level}_hover">${options([['', 'Standard (accent)'], ...colorChoices],
          typography.find((r) => r.level === l.level)?.hover ?? '')}</select></label>
      </div></details>`).join('')}
    <div class="row"><button>Spara typografi</button></div>
  </form></section>`;
};

export const homePage = (groups) => layout('Teman', `<h1>Teman</h1>
  ${groups.length ? groups.map((g) => `<section><h2>${esc(g.name)}</h2>${themeList(g.themes, '/tema')}</section>`).join('')
    : '<p class="muted">Inget upplagt än. Börja i Admin.</p>'}`);

export const themePage = (theme, group, { colors, fonts, icons, logos, typography }) => layout(theme.name, `
  <p class="muted">${esc(group.name)} · ${theme.id}</p>
  <h1>${esc(theme.name)}</h1>
  <p>${esc(theme.description)}</p>
  <p><a href="/api/teman/${theme.id}">JSON format</a> · <a href="/api/teman/${theme.id}/css">CSS</a></p>
  ${preview(theme, colors, fonts, typography)}
  ${readability(colors, theme.scaleMode)}
  <section><h2>Färger</h2>${swatches(colors, theme.scaleMode)}</section>
  <section><h2>Fonter</h2>${fontList(fonts)}</section>
  <section><h2>Logotyper och favicon</h2>${logoList(logos)}</section>
  <section><h2>Ikonlänkar</h2>${iconList(icons)}</section>
  ${theme.usageRule ? `<section><h2>Användningsregel</h2><p class="rule">${esc(theme.usageRule)}</p></section>` : ''}`);

export const adminPage = (groups) => layout('Admin', `<h1>Admin</h1>
  <p><a href="/admin/importera">Importera tema från text</a></p>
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

export const editThemePage = (theme, group, { colors, fonts, icons, logos, typography }, suggestion) => layout(theme.name, `
  <p class="muted"><a href="/admin">Admin</a> · ${esc(group.name)} · ${theme.id}</p>
  <h1>${esc(theme.name)}</h1>
  <p><a href="/tema/${theme.id}">Förhandsvisa och kontrollera läsbarhet</a></p>
  <form class="row" method="post" action="/admin/tema/${theme.id}">${themeFields(theme)}<button>Spara</button></form>
  ${colorForms(theme, colors, suggestion)}
  ${fontForms(theme, fonts)}
  ${typographyForm(theme, colors, fonts, typography)}
  ${logoForms(theme, logos)}
  ${iconForms(theme, icons)}
  ${ruleForm(theme)}
  <section><h2>Duplicera temat</h2>
    <form class="row" method="post" action="/admin/tema/${theme.id}/duplicera">
      <label class="grow">Namn på kopian<input name="name" required value="${esc(`${theme.name} (kopia)`)}"></label>
      <button class="quiet">Duplicera</button></form></section>
  <section>${confirmDelete(`/admin/tema/${theme.id}/ta-bort`, 'Ta bort temat')}</section>
  <script src="/admin.js" defer></script>`, true);

export const messagePage = (message) => layout(message, `<h1>${esc(message)}</h1><p><a href="/">Till startsidan</a></p>`);

export const formatPage = () => layout('Format', `<h1>Format för teman</h1>
  <p>Ett tema skrivs som JSON, på samma sätt som under ”JSON format”. Texten går att dela och att
  läsa in under <a href="/admin/importera">Importera</a>.</p>
  <section><h2>Exempel</h2><pre>${esc(EXAMPLE)}</pre></section>
  <section><h2>Instruktion till en LLM</h2>
    <p>Kopiera, lägg till en beskrivning av temat du gillar sist och skicka till valfri LLM.
    Läs sedan in svaret under Importera.</p>
    <textarea id="prompt" rows="18" readonly>${esc(PROMPT)}</textarea>
    <div class="row"><button type="button" data-copy="prompt">Kopiera instruktionen</button></div></section>
  <script src="/copy.js" defer></script>`);

export const importPage = (groups, { text = '', target = '', error = '' } = {}) => {
  const option = (value, label) =>
    `<option value="${value}"${value === target ? ' selected' : ''}>${esc(label)}</option>`;
  return layout('Importera', `<h1>Importera tema</h1>
  <p><a href="/format">Så skrivs ett tema</a></p>
  ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
  ${groups.length ? `<form method="post" action="/admin/importera">
    <label>Temat som text<textarea name="text" rows="16" required>${esc(text)}</textarea></label>
    <div class="row"><label>Lägg in som<select name="target" required>
      <optgroup label="Nytt tema i gruppen">${groups.map((g) => option(`group:${g.id}`, g.name)).join('')}</optgroup>
      ${groups.some((g) => g.themes.length) ? `<optgroup label="Ersätt ett befintligt tema">${groups.flatMap((g) =>
        g.themes.map((t) => option(`theme:${t.id}`, `${g.name}: ${t.name} (${t.id})`))).join('')}</optgroup>` : ''}
    </select></label><button>Importera</button></div></form>`
    : '<p>Skapa en grupp i Admin först.</p>'}`, true);
};

export const confirmReplacePage = (theme, data, { text, target }) => layout('Ersätt tema', `
  <h1>Ersätta ${esc(theme.name)} (${theme.id})?</h1>
  <p>Allt innehåll i temat byts mot <strong>${esc(data.name)}</strong>: ${data.colors.length} färger,
  ${data.fonts.length} fonter, ${data.logos.length} logotyper och ${data.icons.length} ikonlänkar. Det går inte att ångra.</p>
  <form method="post" action="/admin/importera">
    <input type="hidden" name="text" value="${esc(text)}"><input type="hidden" name="target" value="${esc(target)}">
    <input type="hidden" name="confirm" value="yes">
    <div class="row"><button>Ja, ersätt</button><a href="/admin/importera">Avbryt</a></div></form>`, true);

export const fontSearchPage = (theme, { query, includeGoogle, results, failed, hidden, more }) => {
  const base = `/admin/tema/${theme.id}`;
  const { head, shown } = fontLoading(results.map((f, id) => ({ ...f, id })));
  return layout('Sök font', `<p class="muted"><a href="${base}">Tillbaka till ${esc(theme.name)}</a></p>
  <h1>Sök font</h1>${head}
  <form class="row" method="get" action="${base}/fontsok">
    <label class="grow">Fontnamn, minst två tecken<input name="q" type="search" required minlength="2" value="${esc(query)}"></label>
    <label class="radio"><input type="checkbox" name="google" value="1"${includeGoogle ? ' checked' : ''}>Visa även Google-designade</label>
    <button>Sök</button></form>
  ${failed.map((name) => `<p class="error" role="alert">${name} svarade inte just nu.</p>`).join('')}
  ${hidden ? `<p class="muted">${hidden} Google-designade träffar är dolda.</p>` : ''}
  ${query && !results.length ? '<p>Inga träffar.</p>' : ''}
  ${results.map((f, i) => `<div class="hit">${shown.has(i)
    ? `<p class="specimen" style="font-family:${esc(shown.get(i))}">${esc(f.name)}: Aa Bb Åå Ää Öö 0123456789</p>` : ''}
    <p><strong>${esc(f.name)}</strong> <span class="muted">${f.source} · Designer: ${f.designers.length ? esc(f.designers.join(', ')) : 'okänd'}</span><br>
      <a href="${esc(f.url)}" rel="noreferrer">${esc(f.url)}</a></p>
    <form class="row" method="post" action="${base}/fontsok">
      <input type="hidden" name="name" value="${esc(f.name)}"><input type="hidden" name="url" value="${esc(f.url)}">
      <label>Lägg till som<select name="role">${Object.entries(FONT_ROLES).map(([role, label]) =>
        `<option value="${role}">${label}</option>`).join('')}<option value="">Egen</option></select></label>
      <label>Rubrik, bara för egen<input name="label"></label>
      <button class="quiet">Lägg till</button></form></div>`).join('')}
  ${more ? '<p class="muted">Fler träffar finns. Skriv mer av namnet.</p>' : ''}`, true);
};
