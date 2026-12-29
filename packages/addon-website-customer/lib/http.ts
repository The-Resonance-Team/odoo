// Pure port of the query-string encoding the customers controller uses for
// its search path.
// Source: odoo-old/addons/website_customer/controllers/main.py
//   customers :156  "?%s" % werkzeug.urls.url_encode(post)
// Werkzeug 3.0.1's url_encode/url_quote semantics are reproduced: mapping
// order is kept, list values repeat the key, and every UTF-8 byte outside
// [A-Za-z0-9_.-/:] is percent-encoded with uppercase hex.

/** A posted filter value: one string, or a list for a repeated parameter. */
export type QueryParamValue = string | readonly string[];

/** The posted filters, in request order. */
export type QueryParams = Readonly<Record<string, QueryParamValue>>;

// encodeURIComponent leaves A-Za-z0-9 - _ . ! ~ * ' ( ) unescaped; Werkzeug
// keeps A-Za-z0-9 - _ . and / : (url_quote's default safe set).
const EXTRA_SAFE = /[!~*'()]/g;

/** Werkzeug's `url_quote` with its default safe characters. */
function urlQuote(value: string): string {
  return encodeURIComponent(value)
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':')
    .replace(EXTRA_SAFE, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** `werkzeug.urls.url_encode`: ordered key/value pairs, list values repeated. */
export function encodeQueryString(params: QueryParams): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    for (const item of typeof value === 'string' ? [value] : value) {
      parts.push(`${urlQuote(key)}=${urlQuote(item)}`);
    }
  }
  return parts.join('&');
}

/** The `search_path` template value (:156): always a leading `?`, as in Odoo. */
export function searchPath(params: QueryParams): string {
  return `?${encodeQueryString(params)}`;
}
