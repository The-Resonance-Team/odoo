// Private ports of the URL primitives the addon leans on: Odoo's
// odoo.tools.urls.urljoin (odoo/tools/urls.py:20-81) and urllib.parse's
// urlencode/quote. They are Odoo core helpers, not addon code; only the
// behavior the addon exercises is reproduced here.

interface UrlParts {
  readonly authority: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

const URL_PARTS = /^((?:[a-zA-Z][a-zA-Z0-9+.-]*:)?\/\/[^/?#]*)?([^?#]*)(\?[^#]*)?(#.*)?$/;

function splitUrl(url: string): UrlParts {
  const match = URL_PARTS.exec(url);
  if (!match) throw new Error(`cannot split URL: ${url}`);
  return {
    authority: match[1] ?? '',
    path: match[2] ?? '',
    query: match[3] ?? '',
    fragment: match[4] ?? '',
  };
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

/** _is_within_path (urls.py:13-18). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/** _contains_dot_segments (urls.py:7-10): dot segments after percent-decoding. */
function hasDotSegments(path: string): boolean {
  return decodeURIComponent(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * Odoo `tools.urls.urljoin` (urls.py:20-81): append a relative URL to a
 * trusted base, keep the base scheme and host, normalize duplicate slashes
 * and refuse dot segments. The extra query and fragment replace the base's.
 */
export function joinUrl(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);
  let extraPath = extraParts.path;
  if (extraParts.authority) {
    if (extraParts.authority !== baseParts.authority || !isWithinPath(extraPath, baseParts.path)) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseParts.path.length);
  }
  let path = baseParts.path;
  if (extraPath) {
    // Odoo strips leading slashes, backslashes and control characters.
    path = `${path}/${stripLeadingUnsafe(extraPath)}`;
  }
  path = path.replace(/\/+/, '/').replace(/\/+/g, '/');
  if (hasDotSegments(path)) throw new Error('Dot segments are not allowed');
  return `${baseParts.authority}${path}${extraParts.query}${extraParts.fragment}`;
}

const ALWAYS_SAFE = /^[A-Za-z0-9_.~-]$/;

/** urllib.parse.quote: UTF-8 bytes, `safe` characters kept, everything else %XX. */
export function quote(value: string, safe = ''): string {
  const safeCharacters = new Set(safe);
  let result = '';
  for (const byte of new TextEncoder().encode(value)) {
    const character = String.fromCharCode(byte);
    if (byte < 0x80 && (ALWAYS_SAFE.test(character) || safeCharacters.has(character))) {
      result += character;
    } else {
      result += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return result;
}

/** urllib.parse.quote_plus: quote with a space turned into '+'. */
function quotePlus(value: string): string {
  return quote(value, ' ').replaceAll(' ', '+');
}

/** Python str() of the scalar values urlencode receives. */
function pythonString(value: string | number | boolean | null | undefined): string {
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (value === null || value === undefined) return 'None';
  return String(value);
}

export type QueryValue = string | number | boolean | null | undefined;

/** urllib.parse.urlencode for a flat mapping, in insertion order. */
export function urlencode(params: Readonly<Record<string, QueryValue>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(pythonString(value))}`)
    .join('&');
}
