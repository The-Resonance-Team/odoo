/**
 * e-invoo direct API constants, request values and response reading.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move.py:11-13,37-80`.
 */
import { E_INVOO_AUTHENTICATION_ERROR_MESSAGE, EInvooRequestError } from './errors';
import { isDict } from './values';

export const E_INVOO_API_URL = 'https://e-invoo.com/aade/api';
export const E_INVOO_TEST_API_URL = 'https://test.e-invoo.com/aade/api';

/** `requests` timeout tuple `(connect, read)` (account_move.py:13). */
export const E_INVOO_TIMEOUT = { connect: 5, read: 30 } as const;

/** Base API URL for the selected environment (account_move.py:53). */
export function eInvooApiUrl(testEnv: boolean): string {
  return testEnv ? E_INVOO_TEST_API_URL : E_INVOO_API_URL;
}

/** Full endpoint URL, `f'{base_url}/{endpoint}'` (account_move.py:56). */
export function eInvooEndpointUrl(endpoint: string, testEnv: boolean): string {
  return `${eInvooApiUrl(testEnv)}/${endpoint}`;
}

/** Request headers, bearer token then JSON accept (account_move.py:57-60). */
export function eInvooHeaders(apiToken: string): { Authorization: string; Accept: string } {
  return { Authorization: `Bearer ${apiToken}`, Accept: 'application/json' };
}

/** Transport values of one POST (account_move.py:55-65); the HTTP call is out of scope. */
export interface EInvooPostRequest {
  method: 'POST';
  url: string;
  headers: { Authorization: string; Accept: string };
  timeout: typeof E_INVOO_TIMEOUT;
  allowRedirects: false;
}

/**
 * Values `requests.post` receives for an e-invoo endpoint.
 *
 * Odoo 20 `account_move.py:53-65`: the test or production base URL with the
 * endpoint appended, the two headers, the `(5, 30)` timeout and no redirects.
 * The JSON or multipart body is built by the caller.
 */
export function eInvooPostRequest(input: {
  endpoint: string;
  testEnv: boolean;
  apiToken: string;
}): EInvooPostRequest {
  return {
    method: 'POST',
    url: eInvooEndpointUrl(input.endpoint, input.testEnv),
    headers: eInvooHeaders(input.apiToken),
    timeout: E_INVOO_TIMEOUT,
    allowRedirects: false,
  };
}

/**
 * Error after a failed HTTP request.
 *
 * Odoo 20 `account_move.py:66-68`: a `requests.RequestException` is logged
 * and raised again as `EInvooRequestError` with its default message.
 */
export function eInvooNetworkError(): EInvooRequestError {
  return new EInvooRequestError();
}

/** Response values the bridge reads (`requests.Response`). */
export interface EInvooHttpResponse {
  statusCode: number;
  /** Decoded body; Odoo tests `if not response.content` on the raw bytes. */
  content: string | null | undefined;
  /** `response.json()`; defaults to `JSON.parse(content)`. */
  json?: () => unknown;
}

/** Formatted provider answer (account_move.py:38-41). */
export interface EInvooFormattedResponse {
  upstream_status: number;
  response: unknown;
}

/**
 * Read a provider response.
 *
 * Odoo 20 `account_move.py:37-50` (`_l10n_gr_edi_format_e_invoo_response`):
 * the status is kept, an empty body leaves `response` null, and a JSON
 * decoding error is swallowed (Python catches `ValueError`; `JSON.parse`
 * raises `SyntaxError`, the only error swallowed here).
 */
export function formatEInvooResponse(response: EInvooHttpResponse): EInvooFormattedResponse {
  const result: EInvooFormattedResponse = {
    upstream_status: response.statusCode,
    response: null,
  };
  const content = response.content;
  if (content === null || content === undefined || content.length === 0) {
    return result;
  }
  const parse = response.json ?? (() => JSON.parse(content));
  try {
    result.response = parse();
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
  }
  return result;
}

/** What `_l10n_gr_edi_post_e_invoo` does after reading the response. */
export type EInvooResponseDecision =
  | { kind: 'authentication-error'; message: string }
  | { kind: 'result'; result: EInvooFormattedResponse };

/**
 * Detect a rejected API token.
 *
 * Odoo 20 `account_move.py:70-80`: a provider response that is a dictionary,
 * has `success is False` and whose `error` contains "invalid api token"
 * (case-insensitively) raises `EInvooAuthenticationError`; every other answer
 * is returned. A non-string truthy `error` would raise in Python on
 * `.lower()`; here it is treated as no match.
 */
export function classifyEInvooResponse(result: EInvooFormattedResponse): EInvooResponseDecision {
  const providerResponse = result.response;
  if (isDict(providerResponse) && providerResponse.success === false) {
    const errorMessage = typeof providerResponse.error === 'string' ? providerResponse.error : '';
    if (errorMessage.toLowerCase().includes('invalid api token')) {
      return { kind: 'authentication-error', message: E_INVOO_AUTHENTICATION_ERROR_MESSAGE };
    }
  }
  return { kind: 'result', result };
}

/**
 * Whether an upstream status is a success.
 *
 * Odoo 20 `account_move_send.py:47`: `200 <= (upstream_status or -1) < 300`;
 * zero, null and missing all become `-1`.
 */
export function upstreamStatusSucceeded(upstreamStatus?: number | null): boolean {
  const status = upstreamStatus || -1;
  return status >= 200 && status < 300;
}
