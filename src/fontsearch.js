// Searches Fontshare and Fontsource. Designers of Google's catalogue come from Google's own metadata.
const FONTSHARE = 'https://api.fontshare.com/v2/fonts';
const FONTSOURCE = 'https://api.fontsource.org/v1/fonts';
const GOOGLE_METADATA = 'https://raw.githubusercontent.com/google/fonts/main';
const LICENSE_FOLDER = { 'OFL-1.1': 'ofl', 'Apache-2.0': 'apache', 'UFL-1.0': 'ufl' };
const DAY_MS = 24 * 60 * 60 * 1000;
const LIMIT = 20;

async function download(url, as = 'json') {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return as === 'json' ? res.json() : res.text();
}

export function createFontSearch(get = download) {
  const cache = new Map();
  // Keeps answers for a day. Failures are not kept.
  function cached(url, as) {
    const hit = cache.get(url);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = get(url, as);
    cache.set(url, { value, expires: Date.now() + DAY_MS });
    value.catch(() => cache.delete(url));
    return value;
  }

  const fontshare = async () => (await cached(FONTSHARE)).fonts.map((f) => ({
    name: f.name,
    source: 'Fontshare',
    designers: f.designers?.map((d) => d.name).filter(Boolean) ?? [],
    url: `https://api.fontshare.com/v2/css?f[]=${f.slug}@400,700&display=swap`,
  }));

  const fontsource = async () => (await cached(FONTSOURCE)).filter((f) => f.category !== 'icons').map((f) => ({
    name: f.family,
    source: 'Fontsource',
    designers: [],
    google: f.type === 'google' ? { id: f.id, license: f.license } : null,
    // Direct link to the font file, so it can be downloaded as it is.
    url: `https://cdn.jsdelivr.net/fontsource/fonts/${f.id}@latest/${f.defSubset}-${
      f.weights.includes(400) ? 400 : f.weights[0]}-normal.woff2`,
  }));

  async function withDesigner(font) {
    const folder = font.google && LICENSE_FOLDER[font.google.license];
    if (!folder) return font;
    try {
      const metadata = await cached(
        `${GOOGLE_METADATA}/${folder}/${font.google.id.replaceAll('-', '')}/METADATA.pb`, 'text');
      const designer = /^designer:\s*"([^"]*)"/m.exec(metadata ?? '')?.[1];
      return designer ? { ...font, designers: [designer] } : font;
    } catch {
      return font; // unknown designer: the font is still shown, marked as such
    }
  }

  const designedByGoogle = (font) => font.designers.some((d) => /\bgoogle\b/i.test(d));

  return async function search(query, { includeGoogle = false } = {}) {
    const wanted = String(query ?? '').trim().toLowerCase();
    if (wanted.length < 2) return { results: [], failed: [], hidden: 0, more: false };

    const sources = { Fontshare: fontshare, Fontsource: fontsource };
    const settled = await Promise.allSettled(Object.values(sources).map((load) => load()));
    const failed = Object.keys(sources).filter((_, i) => settled[i].status === 'rejected');
    const matches = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : []))
      .filter((f) => f.name.toLowerCase().includes(wanted))
      // Names that start with the search come first.
      .sort((a, b) => b.name.toLowerCase().startsWith(wanted) - a.name.toLowerCase().startsWith(wanted)
        || a.name.localeCompare(b.name));

    // Look up designers only for as many as are needed to fill the page.
    const results = [];
    let hidden = 0;
    let next = 0;
    while (results.length < LIMIT && next < matches.length) {
      const batch = await Promise.all(matches.slice(next, next + LIMIT).map(withDesigner));
      next += batch.length;
      for (const font of batch) {
        if (!includeGoogle && designedByGoogle(font)) hidden += 1;
        else results.push(font);
      }
    }
    return { results: results.slice(0, LIMIT), failed, hidden, more: results.length > LIMIT || next < matches.length };
  };
}
