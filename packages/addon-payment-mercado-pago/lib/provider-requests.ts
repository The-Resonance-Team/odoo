// Pure port of the request helpers of payment_mercado_pago's
// payment.provider (payment_provider.py:255-339, Odoo 20 @ 67611077d3ee).
// The HTTP call, the token fetch and the write stay with the caller.

import { API_URL, PLATFORM_ID, PROXY_URL } from './const';
import { joinUrl } from './urls';

export interface RequestUrlOptions {
  readonly isProxyRequest?: boolean;
}

/**
 * _build_request_url (:257-265): the proxy URL for OAuth/token requests, the
 * Mercado Pago API otherwise.
 */
export function buildRequestUrl(endpoint: string, options: RequestUrlOptions = {}): string {
  return options.isProxyRequest ? joinUrl(PROXY_URL, endpoint) : joinUrl(API_URL, endpoint);
}

export interface RequestHeaderValues {
  readonly method: string;
  readonly idempotencyKey?: string | null;
  readonly isProxyRequest?: boolean;
  readonly isRefreshTokenRequest?: boolean;
  /**
   * The token `_mercado_pago_fetch_access_token` returns. Odoo fetches it
   * inside the header builder; the pure port takes it as a value.
   */
  readonly accessToken?: string | null;
}

/**
 * _build_request_headers (:267-292): the platform id on every request, the
 * idempotency key on POSTs that carry one, and the bearer token except on
 * proxy and refresh-token requests.
 */
export function buildRequestHeaders(values: RequestHeaderValues): Record<string, string> {
  const headers: Record<string, string> = { 'X-Platform-Id': PLATFORM_ID };
  if (values.method === 'POST' && values.idempotencyKey) {
    headers['X-Idempotency-Key'] = values.idempotencyKey;
  }
  if (!values.isProxyRequest && !values.isRefreshTokenRequest) {
    if (!values.accessToken) {
      throw new Error('an access token is required for a Mercado Pago API request');
    }
    headers.Authorization = `Bearer ${values.accessToken}`;
  }
  return headers;
}

export interface AccessTokenState {
  readonly accessToken: string | null;
  /** Epoch milliseconds; null models Odoo's empty Datetime (a legacy token). */
  readonly expiry: number | null;
}

/** _mercado_pago_fetch_access_token (:305-309): reuse a token still valid at now. */
export function isAccessTokenValid(state: AccessTokenState, now: number): boolean {
  return Boolean(state.accessToken) && (state.expiry === null || state.expiry >= now);
}

export interface RefreshTokenPayloadValues {
  readonly refreshToken: string | null;
  readonly accountCountryCode: string;
  readonly isLive: boolean;
}

/** _mercado_pago_fetch_access_token (:311-315): the proxy refresh payload. */
export function refreshTokenPayload(values: RefreshTokenPayloadValues): {
  refresh_token: string | null;
  account_country_code: string;
  is_live: boolean;
} {
  return {
    refresh_token: values.refreshToken,
    account_country_code: values.accountCountryCode.toLowerCase(),
    is_live: values.isLive,
  };
}

/** Odoo backdates the access token expiry by 31 days (:323-327). */
export const ACCESS_TOKEN_BACKDATE_MS = 31 * 24 * 60 * 60 * 1000;

/**
 * _mercado_pago_fetch_access_token (:323-327): now + expires_in - 31 days,
 * as epoch milliseconds.
 */
export function accessTokenExpiry(now: number, expiresInSeconds: number | string): number {
  return now + Math.trunc(Number(expiresInSeconds)) * 1000 - ACCESS_TOKEN_BACKDATE_MS;
}

export interface AccessTokenResponse {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_in: number | string;
  readonly now: number;
}

/** _mercado_pago_fetch_access_token (:328-332): the values written back. */
export function accessTokenWriteValues(response: AccessTokenResponse): {
  mercado_pago_access_token: string;
  mercado_pago_access_token_expiry: number;
  mercado_pago_refresh_token: string;
} {
  return {
    mercado_pago_access_token: response.access_token,
    mercado_pago_access_token_expiry: accessTokenExpiry(response.now, response.expires_in),
    mercado_pago_refresh_token: response.refresh_token,
  };
}

/**
 * _parse_response_error (:335-339): the `message` of the decoded response
 * body, or an empty string.
 */
export function parseResponseError(body: unknown): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { readonly message?: unknown }).message;
    if (message == null) return '';
    return typeof message === 'string' ? message : String(message);
  }
  return '';
}
