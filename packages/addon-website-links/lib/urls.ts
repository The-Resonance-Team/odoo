// Pure port of the Odoo 20 URL helper used by the website_links short-URL
// host compute. Source: odoo-old/odoo/tools/urls.py:7-81.

export type UrlJoinErrorCode = 'absolute-url' | 'dot-segments' | 'invalid-encoding';

/**
 * The failure branches of `urljoin`: Odoo raises `ValueError` for absolute
 * extras and dot segments, and `UnicodeDecodeError` for a path that is not
 * valid UTF-8. The port folds them into one error with a stable code.
 */
export class UrlJoinError extends Error {
  readonly code: UrlJoinErrorCode;

  constructor(code: UrlJoinErrorCode, message: string) {
    super(message);
    this.name = 'UrlJoinError';
    this.code = code;
  }
}

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** Schemes for which Python's `urlunsplit` writes an authority marker. */
const NETLOC_SCHEMES = new Set([
  'ftp',
  'ftps',
  'git',
  'gopher',
  'http',
  'https',
  'imap',
  'ldap',
  'news',
  'nntp',
  'prospero',
  'rsync',
  'rtsp',
  'sftp',
  'smtp',
  'ssh',
  'svn',
  'telnet',
  'wais',
  'ws',
  'wss',
]);

/** Python `urllib.parse.urlsplit` for the URL shapes this module handles. */
function splitUrl(value: string): SplitUrl {
  let rest = value;
  let fragment = '';
  const fragmentIndex = rest.indexOf('#');
  if (fragmentIndex !== -1) {
    fragment = rest.slice(fragmentIndex + 1);
    rest = rest.slice(0, fragmentIndex);
  }
  let query = '';
  const queryIndex = rest.indexOf('?');
  if (queryIndex !== -1) {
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
    const afterSlashes = rest.slice(2);
    const authorityEnd = afterSlashes.search(/[/?#]/);
    if (authorityEnd === -1) {
      netloc = afterSlashes;
      rest = '';
    } else {
      netloc = afterSlashes.slice(0, authorityEnd);
      rest = afterSlashes.slice(authorityEnd);
    }
  }
  return { scheme, netloc, path: rest, query, fragment };
}

/** Python `urllib.parse.urlunsplit`. */
function unsplitUrl(parts: SplitUrl): string {
  let path = parts.path;
  if (
    parts.netloc ||
    (parts.scheme && NETLOC_SCHEMES.has(parts.scheme) && !path.startsWith('//'))
  ) {
    if (path && !path.startsWith('/')) {
      path = `/${path}`;
    }
    path = `//${parts.netloc}${path}`;
  }
  let result = parts.scheme ? `${parts.scheme}:${path}` : path;
  if (parts.query) {
    result += `?${parts.query}`;
  }
  if (parts.fragment) {
    result += `#${parts.fragment}`;
  }
  return result;
}

/**
 * Python `urllib.parse.unquote(path, errors='strict')`: valid `%XX` escapes
 * become bytes, literal text is UTF-8 encoded, and the whole is decoded as
 * strict UTF-8. Malformed escapes stay literal, like Python.
 */
function unquoteToUtf8(value: string): string {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let literal = '';
  const flushLiteral = () => {
    if (literal) {
      chunks.push(encoder.encode(literal));
      literal = '';
    }
  };
  let index = 0;
  while (index < value.length) {
    const hex = value.slice(index + 1, index + 3);
    if (value[index] === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      flushLiteral();
      chunks.push(Uint8Array.of(Number.parseInt(hex, 16)));
      index += 3;
    } else {
      literal += value[index];
      index += 1;
    }
  }
  flushLiteral();
  const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new UrlJoinError('invalid-encoding', 'URL path is not valid UTF-8');
  }
}

/** `_contains_dot_segments` (odoo/tools/urls.py:7-10). */
function containsDotSegments(path: string): boolean {
  return unquoteToUtf8(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * Odoo's `lstrip` set at odoo/tools/urls.py:72: drop leading slashes,
 * backslashes and control characters (U+0000-U+0020) so a browser cannot read
 * the join as an authority.
 */
function stripLeadingUnsafe(value: string): string {
  let index = 0;
  while (index < value.length) {
    const character = value[index];
    if (character !== '/' && character !== '\\' && character.charCodeAt(0) > 0x20) {
      break;
    }
    index += 1;
  }
  return value.slice(index);
}

/** `_is_within_path` (odoo/tools/urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * `urljoin` (odoo/tools/urls.py:20-81): joins a trusted base URL with a
 * relative URL, keeping the base scheme and authority, rejecting absolute
 * extras that leave the base host or path, and refusing `.`/`..` segments
 * (including percent-encoded ones). Query and fragment come from the extra.
 */
export function urlJoin(base: string, extra: string): string {
  const baseUrl = splitUrl(base);
  const extraUrl = splitUrl(extra);
  let extraPath = extraUrl.path;

  if (extraUrl.scheme || extraUrl.netloc) {
    // An absolute extra is allowed only when it matches the base and stays
    // under the base path.
    if (
      extraUrl.scheme !== baseUrl.scheme ||
      extraUrl.netloc !== baseUrl.netloc ||
      !isWithinPath(extraPath, baseUrl.path)
    ) {
      throw new UrlJoinError(
        'absolute-url',
        'Extra URL must use same scheme and host as base, and begin with base path',
      );
    }
    extraPath = extraPath.slice(baseUrl.path.length);
  }

  let path = baseUrl.path;
  if (extraPath) {
    // A browser would resolve a leading backslash or control character as an
    // authority, so strip them before joining (odoo/tools/urls.py:69-73).
    extraPath = stripLeadingUnsafe(extraPath);
    path = `${path}/${extraPath}`;
  }

  path = path.replace(/\/+/g, '/');

  if (containsDotSegments(path)) {
    throw new UrlJoinError('dot-segments', 'Dot segments are not allowed');
  }

  return unsplitUrl({ ...baseUrl, path, query: extraUrl.query, fragment: extraUrl.fragment });
}
