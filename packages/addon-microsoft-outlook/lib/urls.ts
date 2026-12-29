// URL helpers Odoo's microsoft_outlook calls: Werkzeug's url_encode (through the
// compatibility layer Odoo installs) and odoo.tools.urls.urljoin.
// Sources: odoo-old/odoo/_monkeypatches/werkzeug.py:465-490, 884-912;
// odoo-old/odoo/tools/urls.py:8-88.
import { pythonStr, type PythonScalar } from './python-values';

const ALWAYS_SAFE = new Set('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~');
const UPPER_HEX = '0123456789ABCDEF';

/** Python urllib.parse.quote_plus (what Werkzeug's url_encode applies to each part). */
export function quotePlus(value: string): string {
  let out = '';
  for (const byte of new TextEncoder().encode(value)) {
    const char = String.fromCharCode(byte);
    if (ALWAYS_SAFE.has(char)) out += char;
    else if (byte === 0x20) out += '+';
    else out += `%${UPPER_HEX[byte >> 4]}${UPPER_HEX[byte & 0x0f]}`;
  }
  return out;
}

/** A value url_encode stringifies like Python: null is omitted, booleans are True/False. */
export type QueryValue = PythonScalar;
export type QueryEntries = Iterable<readonly [string, QueryValue]>;

/** Werkzeug url_encode (odoo/_monkeypatches/werkzeug.py:884-912, 465-490). */
export function urlEncode(params: Record<string, QueryValue> | QueryEntries): string {
  const entries: QueryEntries =
    typeof (params as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function'
      ? (params as QueryEntries)
      : Object.entries(params as Record<string, QueryValue>);
  const parts: string[] = [];
  for (const [key, value] of entries) {
    if (value === null || value === undefined) continue;
    parts.push(`${quotePlus(key)}=${quotePlus(pythonStr(value))}`);
  }
  return parts.join('&');
}

/** The five components of Python's urllib.parse.urlsplit. */
export interface UrlParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

const SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

/** Python urllib.parse.urlsplit for the URLs Odoo's urljoin receives. */
export function splitUrl(url: string): UrlParts {
  let rest = url;
  let scheme = '';
  const schemeMatch = SCHEME_RE.exec(rest);
  if (schemeMatch) {
    scheme = (schemeMatch[1] ?? '').toLowerCase();
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    rest = rest.slice(2);
    const end = rest.search(/[/?#]/);
    const stop = end === -1 ? rest.length : end;
    netloc = rest.slice(0, stop);
    rest = rest.slice(stop);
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

const USES_NETLOC = new Set(['ftp', 'http', 'https', 'ws', 'wss', 'ftps', 'sftp', 'file']);

/** Python urllib.parse.urlunsplit. */
export function unparseUrl(parts: UrlParts): string {
  let url = parts.path;
  if (parts.netloc || (parts.scheme && USES_NETLOC.has(parts.scheme) && !url.startsWith('//'))) {
    if (url && !url.startsWith('/')) url = `/${url}`;
    url = `//${parts.netloc}${url}`;
  }
  if (parts.scheme) url = `${parts.scheme}:${url}`;
  if (parts.query) url = `${url}?${parts.query}`;
  if (parts.fragment) url = `${url}#${parts.fragment}`;
  return url;
}

/**
 * Python urllib.parse.unquote(path, errors='strict'): valid %XX escapes are
 * decoded as UTF-8, anything else is kept; invalid UTF-8 throws like Python.
 */
export function unquote(value: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < value.length;) {
    const pair = value.slice(index + 1, index + 3);
    if (value[index] === '%' && /^[0-9a-fA-F]{2}$/.test(pair)) {
      bytes.push(Number.parseInt(pair, 16));
      index += 3;
      continue;
    }
    const code = value.codePointAt(index) ?? 0;
    const char = String.fromCodePoint(code);
    bytes.push(...encoder.encode(char));
    index += char.length;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
}

function containsDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * odoo.tools.urls.urljoin (odoo/tools/urls.py:23-88): join a trusted base with
 * a relative URL, reject dot segments and foreign scheme/host, and keep the
 * base scheme/netloc.
 */
export function urlJoin(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);
  let extraPath = extraParts.path;
  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraParts.path, baseParts.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraParts.path.slice(baseParts.path.length);
  }
  let path = baseParts.path;
  if (extraPath) {
    // Python lstrip('/\\\x00-\x20'): slashes, backslashes, controls and space.
    let start = 0;
    while (start < extraPath.length) {
      const char = extraPath[start] as string;
      if (char !== '/' && char !== '\\' && extraPath.charCodeAt(start) > 0x20) break;
      start += 1;
    }
    extraPath = extraPath.slice(start);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/{2,}/g, '/');
  if (containsDotSegments(path)) throw new Error('Dot segments are not allowed');
  return unparseUrl({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}
