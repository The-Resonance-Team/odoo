/**
 * Python `urllib.parse.quote` (werkzeug's `url_quote`) for the portal URL
 * helpers. Python keeps only ASCII letters, digits and `_.-~` unescaped; every
 * other character is emitted as uppercase `%XX` UTF-8 bytes. JavaScript's
 * `encodeURIComponent` additionally keeps `!'()*`, so those are escaped here.
 *
 * Odoo sources: `odoo/tools/misc.py` (format helpers) and the werkzeug
 * `url_encode` calls in `portal/models/portal_mixin.py:41-72`,
 * `portal/models/portal_mixin.py:121-147` and
 * `portal/controllers/portal.py:31-103`.
 */
export function urlQuote(value: string): string {
  let result = '';
  for (const char of value) {
    if (/[A-Za-z0-9_.\-~]/.test(char)) {
      result += char;
      continue;
    }
    for (const byte of Buffer.from(char, 'utf8')) {
      result += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return result;
}

/**
 * Werkzeug's `urls.url_encode` over an ordered mapping: `key=value` pairs
 * joined by `&`, both sides quoted with `urlQuote`. Python dict order is
 * insertion order, so callers pass an ordered record.
 */
export function urlEncode(params: Readonly<Record<string, string | number>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${urlQuote(key)}=${urlQuote(String(value))}`)
    .join('&');
}
