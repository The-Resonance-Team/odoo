// URL helpers for the calendar and location links.
// Source: odoo-old/addons/website_event_track/models/event_track.py:713-766
// (`tools.urls.urljoin`, `werkzeug.urls.url_encode`).

/**
 * `tools.urls.urljoin(base, url)`: an absolute url wins, otherwise the path
 * is appended to the base with exactly one slash between them.
 */
export function urlJoin(base: string, url: string): string {
  if (!url) return base;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) return url;
  return `${base.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
}

/**
 * `werkzeug.urls.url_encode(params)`: a query string in insertion order,
 * `quote_plus` encoding (a space is `+`). `URLSearchParams` has the same
 * encoding, so the port is its `toString`.
 */
export function urlEncode(params: Readonly<Record<string, string>>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) search.append(key, value);
  return search.toString();
}
