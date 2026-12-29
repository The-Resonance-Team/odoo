// Pure port of Odoo 20's strict URL join (odoo/tools/urls.py:20-81), used by
// payment_redsys for the request and notification URLs.

interface UrlParts {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

/** Schemes urllib.parse.urlunsplit writes with an authority component. */
const NETLOC_SCHEMES = new Set(['ftp', 'http', 'https', 'ws', 'wss']);

function splitUrl(value: string): UrlParts {
  let rest = value;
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
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[1].toLowerCase();
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const slashIndex = rest.indexOf('/', 2);
    if (slashIndex >= 0) {
      netloc = rest.slice(2, slashIndex);
      rest = rest.slice(slashIndex);
    } else {
      netloc = rest.slice(2);
      rest = '';
    }
  }
  return { scheme, netloc, path: rest, query, fragment };
}

function urlUnsplit({ scheme, netloc, path, query, fragment }: UrlParts): string {
  let url = path;
  if (netloc || (scheme && NETLOC_SCHEMES.has(scheme) && !url.startsWith('//'))) {
    if (url && !url.startsWith('/')) url = `/${url}`;
    url = `//${netloc}${url}`;
  }
  if (scheme) url = `${scheme}:${url}`;
  if (query) url = `${url}?${query}`;
  if (fragment) url = `${url}#${fragment}`;
  return url;
}

/** `_contains_dot_segments` (urls.py:7-10): check the decoded path. */
function containsDotSegments(path: string): boolean {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // Python's unquote leaves malformed escapes alone; decoding failed, so
    // inspect the raw path instead.
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

/** `_is_within_path` (urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * Python's lstrip of '/', '\\' and the control/space range (urls.py:69-73): a
 * path starting with '//example.com/' must not become an authority in a
 * browser redirect.
 */
function stripLeadingUnsafe(value: string): string {
  let index = 0;
  while (index < value.length) {
    const character = value[index];
    if (character !== '/' && character !== '\\' && value.charCodeAt(index) > 0x20) break;
    index += 1;
  }
  return value.slice(index);
}

/**
 * `odoo.tools.urls.urljoin` (urls.py:20-81): join a trusted base with a
 * relative URL, keeping the base scheme and authority, forbidding dot segments
 * and refusing an absolute extra that leaves the base path.
 */
export function joinUrl(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);
  let path = baseParts.path;
  let extraPath = extraParts.path;

  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraPath, path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(path.length);
  }

  if (extraPath) {
    // Python lstrips '/', '\\' and the control/space range: a path starting
    // with '//example.com/' must not resolve as an absolute URL.
    extraPath = stripLeadingUnsafe(extraPath);
    path = `${path}/${extraPath}`;
  }

  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) throw new Error('Dot segments are not allowed');

  return urlUnsplit({ ...baseParts, path, query: extraParts.query, fragment: extraParts.fragment });
}
