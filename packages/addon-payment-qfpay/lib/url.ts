// Odoo's strict URL join and Python's urlencode/quote_plus.
// Source: odoo/tools/urls.py:20-... and urllib.parse (Odoo 20 @ 67611077d3ee).

interface UrlParts {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

// urllib.parse.urlsplit for the absolute URLs and plain paths used here.
function urlsplit(url: string): UrlParts {
  let rest = url;
  let fragment = '';
  const hashIndex = rest.indexOf('#');
  if (hashIndex >= 0) {
    fragment = rest.slice(hashIndex + 1);
    rest = rest.slice(0, hashIndex);
  }
  let query = '';
  const queryIndex = rest.indexOf('?');
  if (queryIndex >= 0) {
    query = rest.slice(queryIndex + 1);
    rest = rest.slice(0, queryIndex);
  }
  let scheme = '';
  const colonIndex = rest.indexOf(':');
  if (colonIndex > 0 && /^[a-zA-Z][a-zA-Z0-9+.-]*$/.test(rest.slice(0, colonIndex))) {
    scheme = rest.slice(0, colonIndex).toLowerCase();
    rest = rest.slice(colonIndex + 1);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const slashIndex = rest.indexOf('/', 2);
    if (slashIndex < 0) {
      netloc = rest.slice(2);
      rest = '';
    } else {
      netloc = rest.slice(2, slashIndex);
      rest = rest.slice(slashIndex);
    }
  }
  return { scheme, netloc, path: rest, query, fragment };
}

function urlunsplit(parts: UrlParts): string {
  let url = parts.path;
  if (parts.netloc) {
    if (url && !url.startsWith('/')) {
      url = `/${url}`;
    }
    url = `//${parts.netloc}${url}`;
  }
  if (parts.scheme) {
    url = `${parts.scheme}:${url}`;
  }
  if (parts.query) {
    url = `${url}?${parts.query}`;
  }
  if (parts.fragment) {
    url = `${url}#${parts.fragment}`;
  }
  return url;
}

// Python str.lstrip('/\\\x00\x01…\x20'): slashes, backslashes and controls.
function stripLeadingUnsafe(path: string): string {
  let index = 0;
  while (index < path.length) {
    const char = path[index];
    if (char.charCodeAt(0) > 0x20 && char !== '/' && char !== '\\') {
      break;
    }
    index += 1;
  }
  return path.slice(index);
}

function containsDotSegments(path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new URIError('Invalid URL path encoding');
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

// path starts with basePath at a segment boundary (urls.py:_is_within_path).
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * `odoo.tools.urls.urljoin` (odoo/tools/urls.py:20): join a trusted base with
 * a relative URL, keeping the base scheme and host, merging path/query and
 * rejecting dot segments. Not RFC 3986 resolution.
 */
export function joinUrl(base: string, extra: string): string {
  if (typeof base !== 'string' || typeof extra !== 'string') {
    throw new TypeError('URL parts must be strings');
  }
  const baseParts = urlsplit(base);
  const extraParts = urlsplit(extra);
  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraParts.path, baseParts.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraParts.path = extraParts.path.slice(baseParts.path.length);
  }
  if (extraParts.path) {
    // A browser treats "/\example.com/" as protocol-relative; strip it all.
    extraParts.path = stripLeadingUnsafe(extraParts.path);
    baseParts.path = `${baseParts.path}/${extraParts.path}`;
  }
  baseParts.path = baseParts.path.replace(/\/+/g, '/');
  if (containsDotSegments(baseParts.path)) {
    throw new Error('Dot segments are not allowed');
  }
  return urlunsplit({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path: baseParts.path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}

// urllib.parse.quote_plus: everything but A-Z a-z 0-9 _.-~ is escaped, then
// spaces become '+'. encodeURIComponent leaves !'()* alone, so escape them.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** `urllib.parse.urlencode` for a flat dict of strings. */
export function urlencode(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`)
    .join('&');
}
