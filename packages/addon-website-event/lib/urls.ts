// URL joining and encoding shared by the website event ports.
// Source: odoo-old/odoo/tools/urls.py (pinned 67611077d3ee)
//   urljoin :20-104
// and Python's urllib.parse.urlencode (quote_plus) used by
// odoo-old/addons/website_event/models/event_event.py:491-515.

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** urllib.parse.urlsplit for the URLs urljoin accepts (RFC 3986 split). */
function splitUrl(value: string): SplitUrl {
  const match = /^(?:([^:/?#]+):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(value);
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/** urllib.parse.urlunsplit. */
function unsplitUrl(url: SplitUrl): string {
  let result = '';
  if (url.scheme) result += url.scheme + ':';
  if (url.netloc) result += '//' + url.netloc;
  result += url.path;
  if (url.query) result += '?' + url.query;
  if (url.fragment) result += '#' + url.fragment;
  return result;
}

/** urllib.parse.unquote with the strict error handling of the dot-segment check. */
function unquoteStrict(value: string): string {
  return decodeURIComponent(value);
}

function containsDotSegments(path: string): boolean {
  let decoded: string;
  try {
    decoded = unquoteStrict(path);
  } catch {
    // Python raises UnicodeDecodeError on malformed escapes; keep the raw path
    // rather than losing the traversal check.
    decoded = path;
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * `urljoin` (urls.py:20-104): join a trusted base with a relative URL, keeping
 * the base scheme and host and refusing dot segments. Behaves like
 * `base + '/' + extra` rather than RFC 3986 resolution.
 */
export function urlJoin(base: string, extra: string): string {
  const b = splitUrl(base);
  const e = splitUrl(extra);
  let path = b.path;
  let ePath = e.path;
  if (e.scheme || e.netloc) {
    // An absolute extra URL is only accepted when it matches the base.
    if (e.scheme !== b.scheme || e.netloc !== b.netloc || !isWithinPath(ePath, path)) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    ePath = ePath.slice(path.length);
  }
  if (ePath) {
    // Prevent urljoin('/', '\\example.com/') from resolving as absolute in a browser:
    // lstrip the slashes, backslashes, controls and spaces LSTRIP_CHARS names.
    let start = 0;
    while (start < ePath.length) {
      const code = ePath.charCodeAt(start);
      const char = ePath[start];
      if (code > 0x20 && char !== '/' && char !== '\\') break;
      start += 1;
    }
    ePath = ePath.slice(start);
    path = `${path}/${ePath}`;
  }
  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  return unsplitUrl({
    scheme: b.scheme,
    netloc: b.netloc,
    path,
    query: e.query,
    fragment: e.fragment,
  });
}

/** Python urllib.parse.quote_plus with the default safe characters. */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** urllib.parse.urlencode: insertion order, quote_plus for keys and values. */
export function urlEncode(params: Record<string, string | number>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(String(value))}`)
    .join('&');
}
