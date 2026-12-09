import { InputError } from './color.js';

export const FONT_ROLES = { heading: 'Rubrik', body: 'Brödtext' };

export const LOGO_KINDS = { logo: 'Logotyp', favicon: 'Favicon' };

// Only web addresses: anything else (such as javascript:) must never become a link.
export function normalizeUrl(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const url = URL.parse(text);
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new InputError('Länken måste börja med http:// eller https://');
  }
  return url.href;
}
