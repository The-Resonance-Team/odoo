// Base URL parsing for the passkey origins of Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/models/auth_passkey_key.py:68-73 (pinned
// 67611077d3ee), which uses werkzeug.urls.url_parse(...).replace(path='')
// .to_url() and url_parse(...).host.
//
// The regex and the URL join mirror werkzeug.urls._uri_re and urlunsplit.

import { VALID_APK_KEY_HASHES } from './android';

interface ParsedUrl {
  readonly scheme: string | null;
  readonly netloc: string | null;
  readonly path: string;
  readonly query: string | null;
  readonly fragment: string | null;
}

const URI_PATTERN = /^([a-z0-9+.-]+):(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/i;

/** werkzeug.urls.url_parse for the absolute base URLs Odoo stores. */
export function parseUrl(value: string): ParsedUrl {
  const match = URI_PATTERN.exec(value);
  if (!match) {
    return { scheme: null, netloc: null, path: value, query: null, fragment: null };
  }
  const [, scheme, netloc, path, query, fragment] = match;
  return {
    scheme: scheme ?? null,
    netloc: netloc ?? null,
    path: path ?? '',
    query: query ?? null,
    fragment: fragment ?? null,
  };
}

function toUrl(parsed: ParsedUrl): string {
  let url = parsed.scheme === null ? '' : `${parsed.scheme}:`;
  if (parsed.netloc) {
    url += `//${parsed.netloc}`;
  }
  url += parsed.path;
  if (parsed.query !== null) {
    url += `?${parsed.query}`;
  }
  if (parsed.fragment !== null) {
    url += `#${parsed.fragment}`;
  }
  return url;
}

/** url_parse(baseUrl).replace(path='').to_url(): scheme, host and port, no path. */
export function originFromBaseUrl(baseUrl: string): string {
  return toUrl({ ...parseUrl(baseUrl), path: '' });
}

/** url_parse(baseUrl).host: the host name without user info or port. */
export function hostFromBaseUrl(baseUrl: string): string {
  const netloc = parseUrl(baseUrl).netloc ?? '';
  const withoutUserInfo = netloc.split('@').at(-1) ?? '';
  if (withoutUserInfo.startsWith('[')) {
    const end = withoutUserInfo.indexOf(']');
    return end === -1 ? withoutUserInfo : withoutUserInfo.slice(0, end + 1);
  }
  return withoutUserInfo.split(':')[0] ?? '';
}

/**
 * _get_allowed_origins (auth_passkey_key.py:68-73): the base origin first,
 * then the Android APK key hashes, then the non-empty ';'-separated values of
 * the auth_passkey.additional_origins config parameter.
 */
export function allowedOrigins(
  baseUrl: string,
  additionalOrigins: string,
  apkKeyHashes: readonly string[] = VALID_APK_KEY_HASHES,
): string[] {
  const extra = additionalOrigins.split(';').filter((origin) => origin !== '');
  return [originFromBaseUrl(baseUrl), ...apkKeyHashes, ...extra];
}
