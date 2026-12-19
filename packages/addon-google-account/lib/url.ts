// Query-string and URL helpers used by the Google service and the OAuth
// callback. Odoo runs on Werkzeug compatibility functions that it re-installs
// in odoo/_monkeypatches/werkzeug.py; these functions reproduce that layer's
// defaults (url_encode/url_decode, URL.decode_query/to_url).
//
// Sources (odoo-old 20.0 at 67611077d3ee):
//   odoo/_monkeypatches/werkzeug.py
//     url_parse :500-545, url_quote :594-626, url_quote_plus :633-647,
//     url_unparse :650-690, url_decode :767-800, url_encode :884-912,
//     BaseURL.host :127-135, BaseURL.decode_query :201-206, BaseURL.to_url :215-220
//   addons/google_account/models/google_service.py :68, :121
//   addons/google_account/controllers/main.py :23-39

/** The five components of a parsed URL, like Python's url_parse tuple. */
export interface UrlParts {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

export type QueryParam = readonly [string, unknown];

const SCHEME_RE = /^[A-Za-z0-9+\-.]+$/;

function isIterable(value: object): value is Iterable<QueryParam> {
  return typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function';
}

// Python quote_plus with the default safe set: alphanumerics and _.-~ stay,
// space becomes '+'.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

// UTF-8 codec for the query helpers. The package has no runtime type
// dependencies, so it does not rely on the host's TextEncoder/TextDecoder.
function utf8Encode(codePoint: number): number[] {
  if (codePoint < 0x80) return [codePoint];
  if (codePoint < 0x800) return [0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f)];
  if (codePoint < 0x10000) {
    return [0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f)];
  }
  return [
    0xf0 | (codePoint >> 18),
    0x80 | ((codePoint >> 12) & 0x3f),
    0x80 | ((codePoint >> 6) & 0x3f),
    0x80 | (codePoint & 0x3f),
  ];
}

function utf8Decode(bytes: number[]): string {
  let out = '';
  let index = 0;
  while (index < bytes.length) {
    const first = bytes[index];
    if (first < 0x80) {
      out += String.fromCharCode(first);
      index += 1;
      continue;
    }
    let needed: number;
    let codePoint: number;
    let minimum: number;
    if ((first & 0xe0) === 0xc0) {
      [needed, codePoint, minimum] = [1, first & 0x1f, 0x80];
    } else if ((first & 0xf0) === 0xe0) {
      [needed, codePoint, minimum] = [2, first & 0x0f, 0x800];
    } else if ((first & 0xf8) === 0xf0) {
      [needed, codePoint, minimum] = [3, first & 0x07, 0x10000];
    } else {
      out += '\uFFFD';
      index += 1;
      continue;
    }
    let valid = index + needed < bytes.length;
    for (let offset = 1; valid && offset <= needed; offset += 1) {
      const next = bytes[index + offset];
      valid = (next & 0xc0) === 0x80;
      codePoint = (codePoint << 6) | (next & 0x3f);
    }
    if (
      !valid ||
      codePoint < minimum ||
      codePoint > 0x10ffff ||
      (codePoint >= 0xd800 && codePoint <= 0xdfff)
    ) {
      out += '\uFFFD';
      index += 1;
      continue;
    }
    out += String.fromCodePoint(codePoint);
    index += needed + 1;
  }
  return out;
}

// Python url_unquote_plus: '+' is a space, percent escapes decode as UTF-8
// with errors replaced.
function unquotePlus(value: string): string {
  const text = value.replace(/\+/g, ' ');
  const bytes: number[] = [];
  let index = 0;
  while (index < text.length) {
    const hex = text.slice(index + 1, index + 3);
    if (text[index] === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 3;
      continue;
    }
    const symbol = String.fromCodePoint(text.codePointAt(index) as number);
    bytes.push(...utf8Encode(symbol.codePointAt(0) as number));
    index += symbol.length;
  }
  return utf8Decode(bytes);
}

/**
 * Port of url_parse (odoo/_monkeypatches/werkzeug.py:500-545). A colon only
 * starts a scheme when the rest of the URL is not a bare port number.
 */
export function splitUrl(url: string): UrlParts {
  let rest = url;
  let scheme = '';
  const colon = rest.indexOf(':');
  if (colon > 0 && SCHEME_RE.test(rest.slice(0, colon))) {
    const after = rest.slice(colon + 1);
    if (after === '' || /[^0-9]/.test(after)) {
      scheme = rest.slice(0, colon).toLowerCase();
      rest = after;
    }
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    let delimiter = rest.length;
    for (const char of '/?#') {
      const found = rest.indexOf(char, 2);
      if (found >= 0) delimiter = Math.min(delimiter, found);
    }
    netloc = rest.slice(2, delimiter);
    rest = rest.slice(delimiter);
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

/** Port of url_unparse (odoo/_monkeypatches/werkzeug.py:650-690). */
export function unparseUrl(parts: UrlParts): string {
  const { scheme, netloc, path, query, fragment } = parts;
  let url = '';
  if (netloc || (scheme && path.startsWith('/'))) {
    const withSlash = path && !path.startsWith('/') ? `/${path}` : path;
    url = `//${netloc}${withSlash}`;
  } else if (path) {
    url = path;
  }
  if (scheme) url = `${scheme}:${url}`;
  if (query) url = `${url}?${query}`;
  if (fragment) url = `${url}#${fragment}`;
  return url;
}

/**
 * Port of BaseURL.host (odoo/_monkeypatches/werkzeug.py:127-135 with
 * _split_netloc/_split_host): the hostname without credentials or port, or
 * null when the URL has no netloc.
 */
export function getUrlHost(url: string): string | null {
  const { netloc } = splitUrl(url);
  if (!netloc) return null;
  const at = netloc.indexOf('@');
  const hostAndPort = at >= 0 ? netloc.slice(at + 1) : netloc;
  if (!hostAndPort.startsWith('[')) {
    const colon = hostAndPort.indexOf(':');
    return colon >= 0 ? hostAndPort.slice(0, colon) : hostAndPort;
  }
  const bracket = hostAndPort.indexOf(']');
  return bracket < 0 ? hostAndPort : hostAndPort.slice(1, bracket);
}

/**
 * Port of url_encode (odoo/_monkeypatches/werkzeug.py:884-912): insertion
 * order, quote_plus encoding, and null/undefined values dropped.
 */
export function urlEncode(params: Record<string, unknown> | Iterable<QueryParam>): string {
  const entries: Iterable<QueryParam> = isIterable(params) ? params : Object.entries(params);
  const pairs: string[] = [];
  for (const [key, value] of entries) {
    if (value === null || value === undefined) continue;
    pairs.push(`${quotePlus(String(key))}=${quotePlus(String(value))}`);
  }
  return pairs.join('&');
}

// Odoo's url_decode returns a MultiDict: values of one key are grouped in the
// order the key was first seen (odoo/_monkeypatches/werkzeug.py:767-800).
function decodeQueryGroups(query: string): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const equal = pair.indexOf('=');
    const key = unquotePlus(equal >= 0 ? pair.slice(0, equal) : pair);
    const value = unquotePlus(equal >= 0 ? pair.slice(equal + 1) : '');
    const values = groups.get(key);
    if (values) values.push(value);
    else groups.set(key, [value]);
  }
  return groups;
}

function flattenGroups(groups: Map<string, string[]>): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const [key, values] of groups) {
    for (const value of values) pairs.push([key, value]);
  }
  return pairs;
}

/**
 * Port of url_decode (odoo/_monkeypatches/werkzeug.py:767-800) as the pairs
 * MultiDict.items(multi=True) yields: empty pairs skipped, a pair without
 * '=' keeps an empty value, '+' decodes to a space.
 */
export function urlDecodeQuery(query: string): Array<[string, string]> {
  return flattenGroups(decodeQueryGroups(query));
}

/**
 * Port of the controller's _build_url_w_params
 * (addons/google_account/controllers/main.py:23-39): merge query_params into
 * url_string's query. With removeDuplicates (the default) the first value of
 * a repeated key wins and an updated key keeps its position; otherwise the
 * MultiDict keeps every old value and appends the new ones after them.
 */
export function buildUrlWithParams(
  urlString: string,
  queryParams: Record<string, string>,
  removeDuplicates = true,
): string {
  const parts = splitUrl(urlString);
  const groups = decodeQueryGroups(parts.query);
  let pairs: Array<[string, string]>;
  if (removeDuplicates) {
    const merged = new Map<string, string>();
    for (const [key, values] of groups) merged.set(key, values[0]);
    for (const [key, value] of Object.entries(queryParams)) merged.set(key, value);
    pairs = [...merged];
  } else {
    for (const [key, value] of Object.entries(queryParams)) {
      const values = groups.get(key);
      if (values) values.push(value);
      else groups.set(key, [value]);
    }
    pairs = flattenGroups(groups);
  }
  return unparseUrl({ ...parts, query: urlEncode(pairs) });
}
