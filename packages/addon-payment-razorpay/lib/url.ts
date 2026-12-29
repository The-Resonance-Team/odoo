// Pure URL helpers used by the Razorpay ports.
//
// urlJoin ports odoo.tools.urls.urljoin (odoo/tools/urls.py:20-89, Odoo 20 @
// 67611077d3ee): join a trusted absolute base with a relative reference,
// keeping the base scheme/host, merging paths, and refusing dot segments or an
// absolute reference outside the base. Only absolute http(s) bases are
// supported here; the addon always passes get_base_url() results.
//
// urlEncode ports urllib.parse.urlencode's quote_plus quoting for a flat
// mapping, which the Odoo code uses for the OAuth URL and the redirect URL.

interface BaseParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
}

interface RelativeParts {
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

const SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
// Strip leading '/', '\\' and C0 control/space characters (urls.py lstrip set).
function stripLeadingPathChars(value: string): string {
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    if (code > 0x20 && value[index] !== '/' && value[index] !== '\\') break;
    index += 1;
  }
  return value.slice(index);
}

function splitBase(base: string): BaseParts {
  const url = new URL(base);
  return { scheme: url.protocol.slice(0, -1), netloc: url.host, path: url.pathname };
}

function splitRelative(value: string): RelativeParts {
  const hashIndex = value.indexOf('#');
  const fragment = hashIndex === -1 ? '' : value.slice(hashIndex + 1);
  const beforeHash = hashIndex === -1 ? value : value.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  const query = queryIndex === -1 ? '' : beforeHash.slice(queryIndex + 1);
  const path = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  return { path, query, fragment };
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

function containsDotSegments(path: string): boolean {
  return decodeURIComponent(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * `urljoin` (odoo/tools/urls.py:20-89) for an absolute base URL.
 * Throws a RangeError-shaped Error when the extra reference is absolute but
 * points outside the base, or when the merged path contains dot segments.
 */
export function urlJoin(base: string, extra: string): string {
  const baseParts = splitBase(base);
  const hasAuthority = SCHEME_PATTERN.test(extra) || extra.startsWith('//');
  let relative: RelativeParts;
  if (hasAuthority) {
    const absolute = new URL(extra, base);
    const scheme = absolute.protocol.slice(0, -1);
    if (
      scheme !== baseParts.scheme ||
      absolute.host !== baseParts.netloc ||
      !isWithinPath(absolute.pathname, baseParts.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    relative = {
      path: absolute.pathname.slice(baseParts.path.length),
      query: absolute.search.slice(1),
      fragment: absolute.hash.slice(1),
    };
  } else {
    relative = splitRelative(extra);
  }

  let path = baseParts.path;
  if (relative.path) {
    const extraPath = stripLeadingPathChars(relative.path);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  const query = relative.query ? `?${relative.query}` : '';
  const fragment = relative.fragment ? `#${relative.fragment}` : '';
  return `${baseParts.scheme}://${baseParts.netloc}${path}${query}${fragment}`;
}

// Python's quote_plus with safe='': like encodeURIComponent, but space is '+'
// and !'()* are escaped while ~ is kept.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** `urllib.parse.urlencode` for a flat mapping, in insertion order. */
export function urlEncode(params: Readonly<Record<string, string | number>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(String(value))}`)
    .join('&');
}
