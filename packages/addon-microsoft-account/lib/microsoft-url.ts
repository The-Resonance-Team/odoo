// Pure URL and query helpers shared by the Microsoft service and auth ports.
// Sources: werkzeug.urls (url_encode, decode_query) used by Odoo 20
// microsoft_account, and CPython urllib.parse.quote_plus. Pinned checkout:
// odoo-old 67611077d3ee.

/** One decoded query parameter, keeping the source order. */
export type QueryParameter = readonly [key: string, value: string];

/**
 * Python `urllib.parse.quote_plus`: letters, digits and `_.-~` stay as-is,
 * a space becomes `+`, everything else is percent-encoded UTF-8.
 */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** Werkzeug `urls.url_encode` over ordered pairs: `key=value` joined by `&`. */
export function urlEncodeEntries(entries: ReadonlyArray<QueryParameter>): string {
  return entries.map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join('&');
}

/** Werkzeug `urls.url_encode` over a plain mapping: insertion order. */
export function urlEncode(params: Readonly<Record<string, string>>): string {
  return urlEncodeEntries(Object.entries(params));
}

/** Werkzeug `decode_query` for one query string: `+` is a space, then percent-decoding. */
export function decodeQuery(query: string): QueryParameter[] {
  if (!query) return [];
  return query
    .split('&')
    .filter((pair) => pair.length > 0)
    .map((pair) => {
      const separator = pair.indexOf('=');
      const key = separator >= 0 ? pair.slice(0, separator) : pair;
      const value = separator >= 0 ? pair.slice(separator + 1) : '';
      return [decodeComponent(key), decodeComponent(value)] as const;
    });
}

function decodeComponent(value: string): string {
  return decodeURIComponent(value.replace(/\+/g, ' '));
}

/** Python `str.strip('/')`: remove leading and trailing slashes only. */
export function stripSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, '');
}
