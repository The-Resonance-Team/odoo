// Pure port of payment_paypal/models/payment_provider.py request helpers
// (Odoo 20 @ 67611077d3ee, payment_provider.py:224-320). Sending requests,
// fetching and storing tokens stay with the caller; these helpers are deferred.

import {
  OAUTH_ODOO_CLIENT_ID,
  OAUTH_ODOO_PARTNER_ID,
  OAUTH_ODOO_TEST_CLIENT_ID,
  OAUTH_ODOO_TEST_PARTNER_ID,
  PAYPAL_PARTNER_ATTRIBUTION_ID,
} from './const';

const PAYPAL_LIVE_API_URL = 'https://api-m.paypal.com';
const PAYPAL_SANDBOX_API_URL = 'https://api-m.sandbox.paypal.com';

/** `_paypal_get_api_url` (payment_provider.py:231-244). */
export function getApiUrl(isLive: boolean): string {
  return isLive ? PAYPAL_LIVE_API_URL : PAYPAL_SANDBOX_API_URL;
}

/** `_paypal_get_oauth_partner_id` (payment_provider.py:246-249). */
export function getOauthPartnerId(isLive: boolean): string {
  return isLive ? OAUTH_ODOO_PARTNER_ID : OAUTH_ODOO_TEST_PARTNER_ID;
}

/** `_paypal_get_oauth_client_id` (payment_provider.py:251-255). */
export function getOauthClientId(isLive: boolean): string {
  return isLive ? OAUTH_ODOO_CLIENT_ID : OAUTH_ODOO_TEST_CLIENT_ID;
}

export interface RequestHeadersInput {
  readonly idempotencyKey?: string | null;
  readonly isRefreshTokenRequest?: boolean;
  readonly paypalOnboardingSharedId?: string | null;
  readonly paypalOnboardingAccessToken?: string | null;
  /** What `_paypal_fetch_access_token` returns; fetching it is a side effect. */
  readonly accessToken?: string | null;
}

/** `_build_request_headers` (payment_provider.py:257-292). */
export function buildRequestHeaders(input: RequestHeadersInput = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'PayPal-Partner-Attribution-Id': PAYPAL_PARTNER_ATTRIBUTION_ID,
  };
  if (input.paypalOnboardingSharedId || input.paypalOnboardingAccessToken) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  } else {
    headers['Content-Type'] = 'application/json';
  }

  if (input.paypalOnboardingAccessToken) {
    headers.Authorization = `Bearer ${input.paypalOnboardingAccessToken}`;
  } else if (!input.isRefreshTokenRequest && !input.paypalOnboardingSharedId) {
    if (!input.accessToken) {
      throw new Error('an access token is required to build PayPal request headers');
    }
    headers.Authorization = `Bearer ${input.accessToken}`;
  }

  if (input.idempotencyKey) headers['PayPal-Request-Id'] = input.idempotencyKey;
  return headers;
}

/**
 * `_paypal_fetch_access_token` expiry test (payment_provider.py:294-300):
 * a token expires five minutes before its recorded expiry.
 */
export function isAccessTokenExpired(now: Date, expiry: Date | null): boolean {
  if (!expiry) return true;
  return now.getTime() > expiry.getTime() - 5 * 60 * 1000;
}

export const ACCESS_TOKEN_ERROR = 'Could not generate a new access token.';

export interface AccessTokenResponse {
  readonly access_token?: string | null;
  readonly expires_in: number;
}

export interface AccessTokenValues {
  readonly paypal_access_token: string;
  readonly paypal_access_token_expiry: Date;
}

/** The values `_paypal_fetch_access_token` stores (payment_provider.py:301-311). */
export function getAccessTokenValues(response: AccessTokenResponse, now: Date): AccessTokenValues {
  const accessToken = response.access_token;
  if (!accessToken) throw new Error(ACCESS_TOKEN_ERROR);
  return {
    paypal_access_token: accessToken,
    paypal_access_token_expiry: new Date(now.getTime() + response.expires_in * 1000),
  };
}

export interface PaypalErrorResponse {
  readonly details?: readonly { readonly description?: string | null }[];
  readonly message?: string | null;
}

/** `_parse_response_error` (payment_provider.py:313-324). */
export function parseResponseError(responseContent: PaypalErrorResponse): string {
  const descriptions = (responseContent.details ?? [])
    .map((detail) => detail.description)
    .filter((description): description is string => Boolean(description));
  return descriptions.join('\n') || (responseContent.message ?? '');
}

export interface RequestAuthInput {
  readonly providerCode: string;
  readonly isRefreshTokenRequest?: boolean;
  readonly paypalOnboardingSharedId?: string | null;
  readonly clientId: string | null;
  readonly clientSecret: string | null;
}

/**
 * `_build_request_auth` (payment_provider.py:326-341): the (user, password)
 * pair, or null for the super() implementation.
 */
export function buildRequestAuth(input: RequestAuthInput): readonly [string | null, string] | null {
  if (
    input.providerCode !== 'paypal' ||
    !(input.isRefreshTokenRequest || input.paypalOnboardingSharedId)
  ) {
    return null;
  }
  if (input.isRefreshTokenRequest) return [input.clientId, input.clientSecret ?? ''];
  return [input.paypalOnboardingSharedId ?? '', ''];
}
