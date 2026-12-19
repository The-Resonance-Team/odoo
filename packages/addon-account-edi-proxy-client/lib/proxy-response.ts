// Pure ports of the response handling of _make_request.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// (pinned 67611077d3ee)
//   HTTP error branch :125-135
//   proxy_error branch :137-156
//
// The HTTP call, token renewal, commit, retry and user archiving are the
// caller's; this module returns the decision instead.

import {
  AccountEdiProxyError,
  INVALID_SIGNATURE_MESSAGE,
  urlErrorMessage,
  urlNotFoundMessage,
} from './proxy-error';

export interface ProxyRpcError {
  readonly code?: number;
  readonly message?: string;
  readonly data?: { readonly message?: string } | null;
}

/** A decoded JSON-RPC response: either `error` or `result`. */
export interface ProxyRpcResponse {
  readonly error?: ProxyRpcError;
  readonly result?: Record<string, unknown>;
}

/** The `proxy_error` object carried inside a successful result. */
export interface ProxyBusinessError {
  readonly code: string;
  readonly message?: string;
}

export type ProxyResponseOutcome =
  | { readonly kind: 'result'; readonly result: Record<string, unknown> }
  | { readonly kind: 'renew-token'; readonly retryAuthType: 'hmac' }
  | {
      readonly kind: 'error';
      readonly error: AccountEdiProxyError;
      readonly deactivateUser: boolean;
    };

// Python truthiness of proxy_error: an empty dict or empty string is absent.
function isPresentProxyError(value: unknown): value is ProxyBusinessError {
  if (!value) return false;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

/**
 * The `if 'error' in response` branch (account_edi_proxy_user.py:125-135):
 * a 404 names the missing url, otherwise the data message falls back to the
 * error message. Always code `connection_error`.
 */
export function classifyResponseError(error: ProxyRpcError, url: string): AccountEdiProxyError {
  if (error.code === 404) {
    return new AccountEdiProxyError('connection_error', urlNotFoundMessage(url));
  }
  const message = error.data?.message || error.message;
  const rendered = message === undefined || message === null ? 'None' : message;
  return new AccountEdiProxyError('connection_error', urlErrorMessage(url, rendered));
}

/**
 * The result branch (account_edi_proxy_user.py:137-156): `proxy_error` is
 * popped from the result. `refresh_token_expired` asks the caller to renew the
 * token, commit and retry with HMAC; `no_such_user` also deactivates the user;
 * `invalid_signature` uses its fixed text; anything else raises the server code
 * and message. Odoo mutates the response; this returns a copy without the key.
 */
export function handleProxyResponse(response: ProxyRpcResponse, url: string): ProxyResponseOutcome {
  if (response.error) {
    return {
      kind: 'error',
      deactivateUser: false,
      error: classifyResponseError(response.error, url),
    };
  }
  const result = response.result;
  if (result === undefined) throw new Error("proxy response has no 'result'");

  const proxyError = result.proxy_error;
  const { proxy_error: _proxyError, ...normalized } = result;
  if (!isPresentProxyError(proxyError)) return { kind: 'result', result: normalized };

  if (proxyError.code === 'refresh_token_expired') {
    return { kind: 'renew-token', retryAuthType: 'hmac' };
  }
  if (proxyError.code === 'invalid_signature') {
    return {
      kind: 'error',
      deactivateUser: false,
      error: new AccountEdiProxyError(proxyError.code, INVALID_SIGNATURE_MESSAGE),
    };
  }
  return {
    kind: 'error',
    deactivateUser: proxyError.code === 'no_such_user',
    error: new AccountEdiProxyError(proxyError.code, proxyError.message || false),
  };
}
