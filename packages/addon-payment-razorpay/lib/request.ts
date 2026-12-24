// Pure decisions of payment_razorpay's payment.provider request helpers.
// Source: addons/payment_razorpay/models/payment_provider.py:276-303 (Odoo 20
// @ 67611077d3ee). Actual HTTP requests, authentication objects and response
// parsing stay with the caller.
import { OAUTH_URL } from './const';

export interface AccessTokenRefreshInput {
  readonly isProxyRequest: boolean;
  readonly accessToken: string | null;
  readonly keyId: string | null;
  readonly accessTokenExpiry: Date;
  readonly now: Date;
}

/**
 * The refresh decision of `_build_request_headers` (payment_provider.py:
 * 276-287): not a proxy request, an access token set, no key id, and the token
 * expired.
 */
export function accessTokenNeedsRefresh(input: AccessTokenRefreshInput): boolean {
  return (
    !input.isProxyRequest &&
    Boolean(input.accessToken) &&
    !input.keyId &&
    input.accessTokenExpiry.getTime() < input.now.getTime()
  );
}

/** The Authorization header of `_build_request_headers`, if any. */
export function authorizationHeader(accessToken: string | null): Record<string, string> | null {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : null;
}

/**
 * `_build_request_url` (payment_provider.py:267-274): the OAuth proxy URL or
 * the Razorpay API URL; null means delegate to the base implementation.
 */
export function requestUrl(input: {
  readonly isRazorpay: boolean;
  readonly endpoint: string;
  readonly apiVersion?: string;
  readonly isProxyRequest?: boolean;
}): string | null {
  if (!input.isRazorpay) return null;
  if (input.isProxyRequest) return `${OAUTH_URL}${input.endpoint}`;
  return `https://api.razorpay.com/${input.apiVersion ?? 'v1'}/${input.endpoint}`;
}

export type RequestAuth =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'none' }
  | { readonly kind: 'basic'; readonly username: string; readonly password: string | null };

/**
 * `_build_request_auth` (payment_provider.py:289-297): key/secret basic auth for
 * direct Razorpay requests; no auth for proxy requests or without a key id.
 */
export function requestAuth(input: {
  readonly isRazorpay: boolean;
  readonly isProxyRequest: boolean;
  readonly keyId: string | null;
  readonly keySecret: string | null;
}): RequestAuth {
  if (!input.isRazorpay) return { kind: 'delegate' };
  if (!input.isProxyRequest && input.keyId) {
    return { kind: 'basic', username: input.keyId, password: input.keySecret };
  }
  return { kind: 'none' };
}

/**
 * `_parse_response_error` (payment_provider.py:299-303): the error description
 * of the parsed response JSON, or ''.
 */
export function parseResponseError(response: unknown): string {
  if (typeof response !== 'object' || response === null) return '';
  const error = (response as { readonly error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return '';
  const description = (error as { readonly description?: unknown }).description;
  return typeof description === 'string' ? description : '';
}
