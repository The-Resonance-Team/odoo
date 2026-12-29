// Port of odoo.tools.urls.urljoin (odoo-old/odoo/tools/urls.py), the safe
// join payment_mollie uses for the Mollie API root
// (models/payment_provider.py:58) and the redirect and webhook URLs
// (models/payment_transaction.py:57-58). Unlike RFC 3986 joins it refuses
// dot segments, keeps the base scheme and host, and raises when an absolute
// extra URL points elsewhere.

import { MOLLIE_API_BASE_URL, RETURN_URL, WEBHOOK_URL } from './constants';

interface UrlParts {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

const URL_PATTERN =
  /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([\s\S]*))?$/;

// urllib.parse.uses_netloc: urlunsplit keeps the '//' for these schemes.
const NETLOC_SCHEMES = new Set([
  'ftp',
  'gopher',
  'hdl',
  'http',
  'https',
  'imap',
  'mms',
  'news',
  'nntp',
  'prospero',
  'rsync',
  'rtsp',
  'rtspu',
  'sftp',
  'shttp',
  'sip',
  'sips',
  'snews',
  'svn',
  'svn+ssh',
  'telnet',
  'wais',
  'ws',
  'wss',
]);

function splitUrl(url: string): UrlParts {
  const match = URL_PATTERN.exec(url);
  if (!match) {
    throw new Error(`cannot split URL: ${url}`);
  }
  return {
    scheme: (match[1] ?? '').toLowerCase(),
    netloc: match[2] ?? '',
    path: match[3] ?? '',
    query: match[4] ?? '',
    fragment: match[5] ?? '',
  };
}

function urlUnsplit(parts: UrlParts): string {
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
  let url = path;
  if (parts.scheme) {
    url = `${parts.scheme}:${url}`;
  }
  if (parts.query) {
    url += `?${parts.query}`;
  }
  if (parts.fragment) {
    url += `#${parts.fragment}`;
  }
  return url;
}

/** urllib.parse.unquote with errors='strict': invalid escapes stay literal. */
function unquoteStrict(value: string): string {
  return value.replace(/(?:%[0-9a-fA-F]{2})+/g, (escapes) => decodeURIComponent(escapes));
}

function containsDotSegments(path: string): boolean {
  return unquoteStrict(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

// urls.urljoin strips '/', '\\' and every code point up to space (0x20) from
// the start of the extra path.
const STRIPPED_LEADING_CHARACTERS = new Set<string>([
  '/',
  '\\',
  ...Array.from({ length: 0x21 }, (_, code) => String.fromCharCode(code)),
]);

function stripLeadingPathCharacters(path: string): string {
  let start = 0;
  while (start < path.length && STRIPPED_LEADING_CHARACTERS.has(path[start])) {
    start += 1;
  }
  return path.slice(start);
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * odoo.tools.urls.urljoin (urls.py:21-90): join a trusted base with a
 * relative URL, merge the extra query and fragment, collapse repeated
 * slashes, and refuse dot segments and absolute extras outside the base.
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
    extraPath = stripLeadingPathCharacters(extraPath);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');

  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  return urlUnsplit({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}

/** payment.provider._build_request_url for mollie (payment_provider.py:54-58). */
export function buildRequestUrl(endpoint: string): string {
  return joinUrl(MOLLIE_API_BASE_URL, endpoint.replace(/^\/+|\/+$/g, ''));
}

/** urls.urljoin(base_url, MollieController._return_url) (payment_transaction.py:57). */
export function buildRedirectUrl(baseUrl: string): string {
  return joinUrl(baseUrl, RETURN_URL);
}

/** urls.urljoin(base_url, MollieController._webhook_url) (payment_transaction.py:58). */
export function buildWebhookUrl(baseUrl: string): string {
  return joinUrl(baseUrl, WEBHOOK_URL);
}
