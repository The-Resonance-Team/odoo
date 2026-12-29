// Supporting port of Odoo's trusted URL join, used by the PayU URL builders.
// Source: odoo-old/odoo/tools/urls.py:20-81 (pinned 67611077d3ee).
// payment_payu calls it in payment_provider.py (action_start_onboarding:88,
// _build_request_url:133-142) and payment_transaction.py:30-31.

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** urllib.parse.urlsplit, keeping empty components. */
function splitUrl(url: string): SplitUrl {
  const match =
    /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(url);
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/** e_path.lstrip('/\\\x00-\x20') from urljoin. */
function stripLeadingPathCharacters(path: string): string {
  let index = 0;
  while (index < path.length) {
    const code = path.charCodeAt(index);
    if (path[index] !== '/' && path[index] !== '\\' && code > 0x20) {
      break;
    }
    index += 1;
  }
  return path.slice(index);
}

/** _is_within_path (urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * urllib.parse.unquote(path, errors='strict'): percent escapes become bytes
 * and decode as UTF-8; a malformed escape is kept literally, invalid UTF-8
 * throws.
 */
function unquote(path: string): string {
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

/** _contains_dot_segments (urls.py:7-10): dot segments after percent-decoding. */
function hasDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * Odoo `tools.urls.urljoin` (urls.py:20-81): append a relative URL to a
 * trusted base, keep the base scheme/host, normalize duplicate slashes and
 * refuse dot segments. An absolute extra must use the same scheme and host
 * and begin with the base path.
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
  const authority = baseUrl.scheme || baseUrl.netloc ? `${baseUrl.scheme}://${baseUrl.netloc}` : '';
  return `${authority}${path}${extraUrl.query ? `?${extraUrl.query}` : ''}${
    extraUrl.fragment ? `#${extraUrl.fragment}` : ''
  }`;
}
