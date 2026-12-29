// Ports of the URL helpers payment_paypal relies on:
// odoo/tools/urls.py urljoin (used for API, return and webhook URLs) and
// odoo/addons/payment/utils.py extract_url_params.

interface SplitUrl {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

const URL_PATTERN =
  /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/s;

function splitUrl(value: string): SplitUrl {
  const match = URL_PATTERN.exec(value);
  const scheme = match?.[1] ?? '';
  const netloc = match?.[2] ?? '';
  const path = match?.[3] ?? '';
  const query = match?.[4] ?? '';
  const fragment = match?.[5] ?? '';
  return { scheme, netloc, path, query, fragment };
}

function urlUnsplit(parts: SplitUrl): string {
  const scheme = parts.scheme ? `${parts.scheme}:` : '';
  const authority = parts.netloc ? `//${parts.netloc}` : '';
  const query = parts.query ? `?${parts.query}` : '';
  const fragment = parts.fragment ? `#${parts.fragment}` : '';
  return `${scheme}${authority}${parts.path}${query}${fragment}`;
}

function containsDotSegments(path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    decoded = path; // Python unquote leaves invalid escapes as they are.
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

// Python's lstrip set is slash, backslash, space and every control character.
function stripLeadingUnsafe(path: string): string {
  let index = 0;
  while (index < path.length) {
    const char = path[index];
    const code = path.charCodeAt(index);
    if (char !== '/' && char !== '\\' && code > 0x20) break;
    index += 1;
  }
  return path.slice(index);
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * `odoo.tools.urls.urljoin`: join a trusted base URL with a relative one.
 * Unlike RFC 3986 joins it keeps the base scheme/host, ignores a scheme/host
 * in `extra` only when it matches the base, and refuses dot segments.
 */
export function joinUrl(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);
  let extraPath = extraParts.path;
  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraPath, baseParts.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseParts.path.length);
  }
  let path = baseParts.path;
  if (extraPath) {
    extraPath = stripLeadingUnsafe(extraPath);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) throw new Error('Dot segments are not allowed');
  return urlUnsplit({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}

function quotePlus(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

/** `urllib.parse.urlencode`: insertion order, spaces as `+`. */
export function urlencode(params: Readonly<Record<string, string | number>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${quotePlus(key)}=${quotePlus(String(value))}`)
    .join('&');
}

/**
 * `payment_utils.extract_url_params`: decoded query parameters of a URL.
 * Like `parse_qsl` defaults, pairs without a value are dropped and a
 * repeated key keeps its last value.
 */
export function extractUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const pair of splitUrl(url).query.split('&')) {
    const separator = pair.indexOf('=');
    if (separator < 0) continue;
    const key = decodeURIComponent(pair.slice(0, separator).replace(/\+/g, ' '));
    const value = decodeURIComponent(pair.slice(separator + 1).replace(/\+/g, ' '));
    if (value === '') continue;
    params[key] = value;
  }
  return params;
}
