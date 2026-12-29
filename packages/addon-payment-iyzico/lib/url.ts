// URL helpers used by the Iyzico request and payload builders.
//
// Sources (Odoo 20 @ 67611077d3ee):
// - odoo/tools/urls.py urljoin: strict join of a trusted base with a relative
//   URL (same scheme/host, no dot segments).
// - werkzeug.urls.url_encode / urllib.parse.urlencode: quote_plus values.
// - addons/payment/utils.py extract_url_params: urlparse(query) + parse_qsl.

interface UrlParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** urllib.parse.urlsplit, for the shapes the addon uses. */
function urlsplit(url: string): UrlParts {
  let rest = url;
  let scheme = '';
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[1];
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const netlocMatch = /^\/\/([^/?#]*)/.exec(rest) as RegExpExecArray;
    netloc = netlocMatch[1];
    rest = rest.slice(netlocMatch[0].length);
  }
  let fragment = '';
  const hashIndex = rest.indexOf('#');
  if (hashIndex !== -1) {
    fragment = rest.slice(hashIndex + 1);
    rest = rest.slice(0, hashIndex);
  }
  let query = '';
  const queryIndex = rest.indexOf('?');
  if (queryIndex !== -1) {
    query = rest.slice(queryIndex + 1);
    rest = rest.slice(0, queryIndex);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

/** urllib.parse.urlunsplit. */
function urlunsplit(parts: UrlParts): string {
  const scheme = parts.scheme ? `${parts.scheme}:` : '';
  const netloc = parts.netloc ? `//${parts.netloc}` : '';
  const query = parts.query ? `?${parts.query}` : '';
  const fragment = parts.fragment ? `#${parts.fragment}` : '';
  return `${scheme}${netloc}${parts.path}${query}${fragment}`;
}

/** Strip leading '/', '\\' and C0 control/space characters (urls.py lstrip set). */
function stripLeadingUnsafe(value: string): string {
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    if (code > 0x20 && value[index] !== '/' && value[index] !== '\\') break;
    index += 1;
  }
  return value.slice(index);
}

/** odoo/tools/urls.py _contains_dot_segments: decoded '.' or '..' segments. */
function containsDotSegments(path: string): boolean {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // Malformed escapes are left literal; Python only raises on bad UTF-8.
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

/** odoo/tools/urls.py _is_within_path. */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * odoo/tools/urls.py urljoin: the base scheme and host are kept, an absolute
 * extra must match them and stay under the base path, dot segments are
 * rejected, and the extra query/fragment win. Throws where Python raises
 * ValueError.
 */
export function joinUrl(base: string, extra: string): string {
  const baseParts = urlsplit(base);
  const extraParts = urlsplit(extra);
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
    extraPath = stripLeadingUnsafe(extraPath);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  return urlunsplit({ ...baseParts, path, query: extraParts.query, fragment: extraParts.fragment });
}

/** Whether a UTF-8 byte is in Python's always-safe quote set: A-Za-z0-9_.-~ */
function isQuoteSafe(byte: number): boolean {
  return (
    (byte >= 0x30 && byte <= 0x39) || // 0-9
    (byte >= 0x41 && byte <= 0x5a) || // A-Z
    (byte >= 0x61 && byte <= 0x7a) || // a-z
    byte === 0x5f || // _
    byte === 0x2e || // .
    byte === 0x2d || // -
    byte === 0x7e // ~
  );
}

/**
 * urllib.parse.quote_plus with its default safe set: UTF-8 bytes, space as
 * '+', everything else as an uppercase %XX escape.
 */
export function quotePlus(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let out = '';
  for (const byte of bytes) {
    if (isQuoteSafe(byte)) {
      out += String.fromCharCode(byte);
    } else if (byte === 0x20) {
      out += '+';
    } else {
      out += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return out;
}

/**
 * payment/utils.py extract_url_params: the query parameters of the URL as a
 * dict. parse_qsl drops blank values and keeps the last duplicate, so does
 * this.
 */
export function extractUrlParams(url: string): Record<string, string> {
  const { query } = urlsplit(url);
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(query)) {
    if (value !== '') {
      params[key] = value;
    }
  }
  return params;
}
