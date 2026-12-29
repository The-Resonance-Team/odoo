// Pure URL helpers mirroring the urllib/werkzeug behavior Odoo 20 relies on.
// Sources: odoo/tools/urls.py urljoin :20-81, and the werkzeug compatibility
// layer Odoo restores in odoo/_monkeypatches/werkzeug.py (url_parse,
// url_unparse, url_decode, url_encode, url_quote_plus).
// Only strings are transformed: ORM records, HTTP requests and redirect
// responses stay in the caller.

import { LinkTrackerError } from './errors';

export interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** Odoo's `_scheme_re` in the monkeypatched url_parse: `[a-zA-Z0-9+-.]+`. */
const SCHEME = /^[a-zA-Z0-9+-.]+$/;

/**
 * `url_parse`/`urlsplit`: scheme, netloc, path, query and fragment. A scheme is
 * only recognized when the text after the colon is not a bare port number, so
 * `localhost:8069` stays a path. Unbalanced IPv6 brackets raise, as Python's
 * urlsplit does.
 */
export function splitUrl(url: string): SplitUrl {
  let rest = url;
  let scheme = '';
  const colon = rest.indexOf(':');
  if (colon > 0) {
    const candidate = rest.slice(0, colon);
    const after = rest.slice(colon + 1);
    if (SCHEME.test(candidate) && (!after || /[^0-9]/.test(after))) {
      scheme = candidate.toLowerCase();
      rest = after;
    }
  }

  let netloc = '';
  if (rest.startsWith('//')) {
    let end = rest.length;
    for (const delimiter of ['/', '?', '#']) {
      const index = rest.indexOf(delimiter, 2);
      if (index >= 0) end = Math.min(end, index);
    }
    netloc = rest.slice(2, end);
    rest = rest.slice(end);
    const opens = (netloc.match(/\[/g) ?? []).length;
    const closes = (netloc.match(/\]/g) ?? []).length;
    if (opens !== closes) throw new Error('Invalid IPv6 URL');
  }

  let fragment = '';
  const hash = rest.indexOf('#');
  if (hash >= 0) {
    fragment = rest.slice(hash + 1);
    rest = rest.slice(0, hash);
  }
  let query = '';
  const question = rest.indexOf('?');
  if (question >= 0) {
    query = rest.slice(question + 1);
    rest = rest.slice(0, question);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

/** `url_unparse`: the inverse of `splitUrl`, with werkzeug's netloc rules. */
export function unparseUrl(url: SplitUrl): string {
  let path = url.path;
  let result = '';
  if (url.netloc || (url.scheme && path.startsWith('/'))) {
    if (path && !path.startsWith('/')) path = `/${path}`;
    result = `//${url.netloc}${path}`;
  } else if (path) {
    result = path;
  }
  if (url.scheme) result = `${url.scheme}:${result}`;
  if (url.query) result = `${result}?${url.query}`;
  if (url.fragment) result = `${result}#${url.fragment}`;
  return result;
}

/** urllib.parse.unquote(path, errors='strict'), with a fatal UTF-8 decode. */
function unquoteStrict(path: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < path.length; index += 1) {
    const char = path[index] as string;
    const hex = path.slice(index + 1, index + 3);
    if (char === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...encoder.encode(char));
    }
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
}

/** `_contains_dot_segments` (urls.py:7-10): dot segments after decoding. */
function hasDotSegments(path: string): boolean {
  return unquoteStrict(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/** `_is_within_path` (urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/** Odoo's `str.lstrip('/\\\\\\x00-\\x20')`: slashes, backslashes, control chars. */
function stripLeadingPathCharacters(path: string): string {
  let index = 0;
  while (index < path.length) {
    const char = path[index] as string;
    if (char !== '/' && char !== '\\' && char.charCodeAt(0) > 0x20) break;
    index += 1;
  }
  return path.slice(index);
}

/**
 * Odoo `tools.urls.urljoin` (odoo/tools/urls.py:20-81): append a relative URL
 * to a trusted base, keep the base scheme/host, normalize repeated slashes and
 * refuse dot segments (checked after percent-decoding). An absolute extra URL
 * is accepted only when it matches the base and starts within its path.
 */
export function joinUrl(base: string, extra: string): string {
  const baseUrl = splitUrl(base);
  const extraUrl = splitUrl(extra);
  let extraPath = extraUrl.path;
  if (extraUrl.scheme || extraUrl.netloc) {
    if (
      extraUrl.scheme !== baseUrl.scheme ||
      extraUrl.netloc !== baseUrl.netloc ||
      !isWithinPath(extraPath, baseUrl.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseUrl.path.length);
  }
  let path = baseUrl.path;
  if (extraPath) {
    path = `${path}/${stripLeadingPathCharacters(extraPath)}`;
  }
  path = path.replace(/\/+/g, '/');
  if (hasDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  return unparseUrl({ ...baseUrl, path, query: extraUrl.query, fragment: extraUrl.fragment });
}

/** Python urllib.parse.quote_plus, which werkzeug's url_encode uses. */
export function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** urllib.parse.unquote_plus: `+` is a space, escapes decode as UTF-8. */
export function unquotePlus(value: string): string {
  const spaced = value.replace(/\+/g, ' ');
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < spaced.length; index += 1) {
    const char = spaced[index] as string;
    const hex = spaced.slice(index + 1, index + 3);
    if (char === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...encoder.encode(char));
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

export type QueryPair = readonly [string, string];

/** `url_decode`: `&`-separated pairs, first `=` splits, empty values kept. */
export function parseQuery(query: string): QueryPair[] {
  const pairs: QueryPair[] = [];
  for (const part of query.split('&')) {
    if (!part) continue;
    const equal = part.indexOf('=');
    if (equal >= 0) {
      pairs.push([unquotePlus(part.slice(0, equal)), unquotePlus(part.slice(equal + 1))]);
    } else {
      pairs.push([unquotePlus(part), '']);
    }
  }
  return pairs;
}

/**
 * `MultiDict.__setitem__`: all values of a key become the single new value at
 * the position of its first occurrence; a new key is appended.
 */
export function setQueryParam(
  pairs: readonly QueryPair[],
  key: string,
  value: string,
): QueryPair[] {
  const result: QueryPair[] = [];
  let replaced = false;
  for (const [pairKey, pairValue] of pairs) {
    if (pairKey !== key) {
      result.push([pairKey, pairValue]);
    } else if (!replaced) {
      result.push([key, value]);
      replaced = true;
    }
  }
  if (!replaced) result.push([key, value]);
  return result;
}

/** `url_encode`: quote_plus each key and value, `&`-separated, in order. */
export function encodeQuery(pairs: readonly QueryPair[]): string {
  return pairs.map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join('&');
}

/** odoo.tools.mail.validate_url: prefix http:// unless the scheme is allowed. */
export function validateUrl(url: string): string {
  const allowed = new Set(['http', 'https', 'ftp', 'ftps']);
  return allowed.has(splitUrl(url).scheme) ? url : `http://${url}`;
}

/** `_compute_absolute_url` (link_tracker.py:69-76). */
export function absoluteUrl(url: string, baseUrl: string): string {
  const parsed = splitUrl(url);
  return parsed.scheme ? url : joinUrl(baseUrl, unparseUrl(parsed));
}

/** `_compute_short_url_host` (link_tracker.py:97-99). */
export function shortUrlHost(baseUrl: string): string {
  return `${baseUrl}/r/`;
}

/**
 * `_compute_short_url` (link_tracker.py:89-95): join the host with the code;
 * an invalid code raises the UserError message. `_compute_short_url_host` and
 * the write of the computed field are the caller's.
 */
export function shortUrl(host: string, code: string): string {
  try {
    return joinUrl(host || '', code || '');
  } catch {
    throw new LinkTrackerError('invalid-short-url-code', 'Please enter valid short URL code.');
  }
}

/** `action_download_qrcode` (link_tracker.py:300-308): the barcode report URL. */
export function qrcodeDownloadUrl(shortUrlValue: string): string {
  return `/report/barcode/QR/${quotePlus(shortUrlValue)}?width=500&height=500&download=1`;
}
