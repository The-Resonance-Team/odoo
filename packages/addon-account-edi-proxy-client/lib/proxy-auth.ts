// Pure ports of OdooEdiProxyAuth, the request signing of the EDI proxy.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_auth.py
// (pinned 67611077d3ee)
//   __init__                 :20-24
//   __get_payload            :26-40
//   __sign_request_with_token :42-45
//   __sign_with_private_key  :47-50
//   __call__                 :52-74
//
// The HTTP request object, the clock, the private-key signature and the ORM
// sudo() are the caller's.

import { createHmac } from 'node:crypto';

import { decodeRefreshToken } from './proxy-base64';
import { pythonJsonDumps, type JsonValue } from './python-json';

/** Odoo's Literal['hmac', 'asymmetric'] (account_edi_proxy_auth.py:20). */
export type ProxyAuthType = 'hmac' | 'asymmetric';

/** The parts of an HTTP request the signature covers. */
export interface ProxyAuthRequest {
  /** request.path_url: path plus query string. */
  readonly pathUrl: string;
  /** request.body: the JSON-RPC payload, as text or raw bytes. */
  readonly body: string | Uint8Array;
}

/** The proxy user values read under sudo() (account_edi_proxy_auth.py:21-24). */
export interface ProxyAuthUserInput {
  readonly idClient?: string | null;
  readonly refreshToken?: string | null;
  readonly privateKey?: unknown;
}

export interface ProxyAuthConfig {
  readonly idClient: string | false;
  readonly refreshToken: string | false;
  readonly hasPrivateKey: boolean;
}

/**
 * __init__ (account_edi_proxy_auth.py:20-24): each value is the user's field
 * or False. Odoo reads the token and key with sudo(); the caller passes the
 * already-sudo values, and the private key is reduced to its presence.
 */
export function computeProxyAuthConfig(
  user: ProxyAuthUserInput | false | null | undefined,
): ProxyAuthConfig {
  if (!user) return { idClient: false, refreshToken: false, hasPrivateKey: false };
  return {
    idClient: user.idClient || false,
    refreshToken: user.refreshToken || false,
    hasPrivateKey: Boolean(user.privateKey),
  };
}

function parsePathUrl(pathUrl: string): { path: string; query: string } {
  const withoutFragment = pathUrl.split('#')[0];
  const queryIndex = withoutFragment.indexOf('?');
  if (queryIndex === -1) return { path: withoutFragment, query: '' };
  return {
    path: withoutFragment.slice(0, queryIndex),
    query: withoutFragment.slice(queryIndex + 1),
  };
}

// werkzeug.url_decode(query) is a MultiDict whose items() yield the first
// value of each key; json.dumps then serializes those items as a dict.
function parseQuery(query: string): Record<string, string> {
  const firstValues = new Map<string, string>();
  for (const [key, value] of new URLSearchParams(query)) {
    if (!firstValues.has(key)) firstValues.set(key, value);
  }
  return Object.fromEntries(firstValues);
}

function decodeBody(body: string | Uint8Array): string {
  return typeof body === 'string' ? body : new TextDecoder('utf-8', { fatal: true }).decode(body);
}

/**
 * __get_payload (account_edi_proxy_auth.py:26-40): the signed message is
 * 'timestamp|url path|id_client|query params|body', with both the query and
 * the parsed body serialized by json.dumps(sort_keys=True).
 */
export function buildProxyAuthPayload(
  request: ProxyAuthRequest,
  timestamp: number,
  idClient: string,
): string {
  const { path, query } = parsePathUrl(request.pathUrl);
  const body = JSON.parse(decodeBody(request.body)) as JsonValue;
  return (
    timestamp +
    '|' +
    path +
    '|' +
    idClient +
    '|' +
    pythonJsonDumps(parseQuery(query), true) +
    '|' +
    pythonJsonDumps(body, true)
  );
}

/**
 * __sign_request_with_token (account_edi_proxy_auth.py:42-45):
 * HMAC-SHA256 over the message, keyed by the base64-decoded refresh token,
 * as lowercase hexadecimal.
 */
export function signRequestWithToken(refreshToken: string, message: string): string {
  return createHmac('sha256', decodeRefreshToken(refreshToken))
    .update(message, 'utf8')
    .digest('hex');
}

export interface ProxyAuthHeadersInput {
  readonly config: ProxyAuthConfig;
  readonly request: ProxyAuthRequest;
  readonly timestamp: number;
  readonly authType?: ProxyAuthType;
  readonly signWithPrivateKey?: (message: string) => string;
}

/**
 * __call__ (account_edi_proxy_auth.py:52-74): without an id_client nothing is
 * added; otherwise the client id and timestamp headers are set, then an
 * asymmetric signature when asked for and a private key exists, else an HMAC
 * signature when a refresh token exists. The timestamp is int(time.time()) and
 * the asymmetric signer (certificate.key._sign) is caller-supplied.
 */
export function computeProxyAuthHeaders({
  config,
  request,
  timestamp,
  authType = 'hmac',
  signWithPrivateKey,
}: ProxyAuthHeadersInput): Record<string, string> {
  if (!config.idClient) return {};

  const headers: Record<string, string> = {
    'odoo-edi-client-id': config.idClient,
    'odoo-edi-timestamp': String(timestamp),
  };
  const message = buildProxyAuthPayload(request, timestamp, config.idClient);

  if (authType === 'asymmetric' && config.hasPrivateKey) {
    if (!signWithPrivateKey) {
      throw new Error('asymmetric proxy auth needs the caller-supplied private-key signer');
    }
    return {
      ...headers,
      'odoo-edi-signature': signWithPrivateKey(message),
      'odoo-edi-signature-type': 'asymmetric',
    };
  }
  if (config.refreshToken) {
    return {
      ...headers,
      'odoo-edi-signature': signRequestWithToken(config.refreshToken, message),
      'odoo-edi-signature-type': 'hmac',
    };
  }
  return headers;
}
