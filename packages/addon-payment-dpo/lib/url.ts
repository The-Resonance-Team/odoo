// Safe URL join. Source: odoo-old/odoo/tools/urls.py (pinned 67611077d3ee),
// used by payment_transaction.py:48 to build the DPO return URL.
//
// The port keeps the source's decisions: scheme and host come from the base,
// an absolute extra URL must agree with them and stay within the base path,
// leading separators are stripped, duplicate slashes are normalized, and dot
// segments are rejected.

export interface UrlParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** The subset of urllib.parse.urlsplit the join depends on. */
export function splitUrl(value: string): UrlParts {
  let rest = value;
  let scheme = '';
  const schemeMatch = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[1].toLowerCase();
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const authority = rest.slice(2);
    const end = authority.search(/[/?#]/);
    const netlocEnd = end === -1 ? authority.length : end;
    netloc = authority.slice(0, netlocEnd);
    rest = authority.slice(netlocEnd);
  }
  let fragment = '';
  const hash = rest.indexOf('#');
  if (hash !== -1) {
    fragment = rest.slice(hash + 1);
    rest = rest.slice(0, hash);
  }
  let query = '';
  const question = rest.indexOf('?');
  if (question !== -1) {
    query = rest.slice(question + 1);
    rest = rest.slice(0, question);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

function unsplit(parts: UrlParts): string {
  let rest = parts.path;
  if (parts.netloc || (parts.scheme && rest.slice(0, 2) !== '//')) {
    if (rest && !rest.startsWith('/')) {
      rest = `/${rest}`;
    }
    rest = `//${parts.netloc}${rest}`;
  }
  let url = parts.scheme ? `${parts.scheme}:${rest}` : rest;
  if (parts.query) {
    url += `?${parts.query}`;
  }
  if (parts.fragment) {
    url += `#${parts.fragment}`;
  }
  return url;
}

/** urllib.parse.unquote with a forgiving fallback for malformed escapes. */
function unquote(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function containsDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/** Strip the characters the source forbids at the start of a joined path. */
function stripLeadingSeparators(value: string): string {
  let index = 0;
  while (index < value.length) {
    const char = value[index];
    if (char.charCodeAt(0) > 0x20 && char !== '/' && char !== '\\') {
      break;
    }
    index += 1;
  }
  return value.slice(index);
}

/**
 * Join a trusted base URL with a relative URL safely (`odoo.tools.urls.urljoin`).
 * Throws when the extra URL is absolute but disagrees with the base scheme,
 * host or path, or when the result contains dot segments.
 */
export function joinUrl(base: string, extra: string): string {
  if (typeof base !== 'string') {
    throw new TypeError('Base URL must be a string');
  }
  if (typeof extra !== 'string') {
    throw new TypeError('Extra URL must be a string');
  }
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
    extraPath = stripLeadingSeparators(extraPath);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  return unsplit({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}
