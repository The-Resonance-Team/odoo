// URL helpers used by the Xendit ports.
// Sources: odoo.tools.urls.urljoin and werkzeug.urls.url_encode, as called by
// odoo-old/addons/payment_xendit (pinned 67611077d3ee).

/**
 * `urljoin(base, path)` for an absolute http(s) base and the relative paths the addon builds
 * (API endpoints, controller routes). The URL API resolves the same references as
 * urllib.parse.urljoin for those shapes; an empty path returns the base unchanged, like Python.
 */
export function urlJoin(baseUrl: string, path: string): string {
  if (!path) return baseUrl;
  return new URL(path, baseUrl).toString();
}

// urllib.parse.quote_plus: UTF-8 percent-encoding with a space as '+', leaving only letters,
// digits and '_.-~' unescaped.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * `urls.url_encode(params)`: application/x-www-form-urlencoded, in insertion order, like
 * urllib.parse.urlencode. Used for the success return URL parameters
 * (payment_transaction.py:172-176, 300-305).
 */
export function urlEncode(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`)
    .join('&');
}
