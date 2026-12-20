/**
 * Port of Odoo's strict `odoo.tools.urls.urljoin`
 * (odoo-old/odoo/tools/urls.py:11-99), used by l10n_id for the QRIS endpoint
 * (models/res_bank.py:13-15).
 *
 * Unlike RFC 3986 joins it behaves like `base + '/' + extra`: it keeps the
 * base scheme and host, strips leading slashes from the extra path, merges
 * query/fragment, normalizes repeated slashes and rejects dot segments or an
 * absolute extra outside the base.
 */

interface UrlParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** `urllib.parse.urlsplit` without normalizing the path (unlike WHATWG URL). */
function splitUrl(value: string): UrlParts {
  let rest = value;
  let scheme = '';
  const schemeMatch = SCHEME_RE.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[0].slice(0, -1).toLowerCase();
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const afterSlashes = rest.slice(2);
    const end = afterSlashes.search(/[/?#]/);
    if (end === -1) {
      netloc = afterSlashes;
      rest = '';
    } else {
      netloc = afterSlashes.slice(0, end);
      rest = afterSlashes.slice(end);
    }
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

function containsDotSegments(path: string): boolean {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // Python's unquote(errors='strict') raises on invalid escapes; keep the raw path.
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

/** Python's lstrip of leading slashes, backslashes and control characters up to space. */
function stripLeadingSlashesAndControls(value: string): string {
  let start = 0;
  while (start < value.length) {
    const char = value[start] as string;
    if (char !== '/' && char !== '\\' && char > ' ') break;
    start += 1;
  }
  return value.slice(start);
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

function urlunsplit(parts: UrlParts): string {
  const authority =
    parts.netloc !== ''
      ? `${parts.scheme}://${parts.netloc}`
      : parts.scheme !== ''
        ? `${parts.scheme}:`
        : '';
  const query = parts.query !== '' ? `?${parts.query}` : '';
  const fragment = parts.fragment !== '' ? `#${parts.fragment}` : '';
  return `${authority}${parts.path}${query}${fragment}`;
}

/**
 * `odoo.tools.urls.urljoin(base, extra)`: the base path is a directory prefix,
 * the extra may repeat the base scheme/host only within it, and a path with a
 * `.` or `..` segment throws.
 */
export function odooUrlJoin(base: string, extra: string): string {
  const b = splitUrl(base);
  const e = splitUrl(extra);
  let path = b.path;
  let extraPath = e.path;

  if (e.scheme || e.netloc) {
    if (e.scheme !== b.scheme || e.netloc !== b.netloc || !isWithinPath(extraPath, path)) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(path.length);
  }

  if (extraPath) {
    // Python's lstrip('/\\\x00-\x20'): leading slashes, backslashes and control
    // characters a browser might read as part of a host.
    extraPath = stripLeadingSlashesAndControls(extraPath);
    path = `${path}/${extraPath}`;
  }

  path = path.replace(/\/{2,}/g, '/');

  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  return urlunsplit({ ...b, path, query: e.query, fragment: e.fragment });
}
