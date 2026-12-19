// Request shaping for the Stripe API.
// Source: Odoo 20 addons/payment_stripe/models/payment_provider.py:496-529.

import { API_VERSION, PROXY_URL } from './const';
import { joinUrl } from './urls';

/** The Stripe API origin. payment_provider.py:500. */
export const STRIPE_API_URL = 'https://api.stripe.com/v1/';

/**
 * Build the URL of a Stripe API request.
 *
 * Odoo `_build_request_url` (payment_provider.py:496-500): proxy requests go to
 * `PROXY_URL`, all others to the Stripe API origin. The non-Stripe provider branch delegates
 * to the base provider and is caller-supplied.
 */
export function buildStripeRequestUrl(
  endpoint: string,
  options: { readonly isProxyRequest?: boolean } = {},
): string {
  return options.isProxyRequest ? joinUrl(PROXY_URL, endpoint) : joinUrl(STRIPE_API_URL, endpoint);
}

/** The values `_build_request_headers` reads from the provider and caller. */
export interface StripeRequestHeadersInput {
  readonly method: string;
  readonly secretKey: string;
  readonly isProxyRequest?: boolean;
  readonly idempotencyKey?: string | null;
  readonly extraHeaders?: Readonly<Record<string, string>>;
}

/**
 * Build the headers of a Stripe API request.
 *
 * Odoo `_build_request_headers` (payment_provider.py:503-524): proxy requests carry no
 * headers; other requests carry the bearer secret, the pinned Stripe version and any extra
 * headers, and POST requests with an idempotency key add it.
 */
export function buildStripeRequestHeaders(
  input: StripeRequestHeadersInput,
): Readonly<Record<string, string>> {
  if (input.isProxyRequest) return {};
  const headers: Record<string, string> = {
    AUTHORIZATION: `Bearer ${input.secretKey}`,
    'Stripe-Version': API_VERSION,
    ...input.extraHeaders,
  };
  if (input.method === 'POST' && input.idempotencyKey) {
    headers['Idempotency-Key'] = input.idempotencyKey;
  }
  return headers;
}

/**
 * Extract the error message from a Stripe error response.
 *
 * Odoo `_parse_response_error` (payment_provider.py:527-529):
 * `response.json().get('error', {}).get('message', '')`.
 */
export function parseStripeResponseError(responseJson: unknown): string {
  if (typeof responseJson !== 'object' || responseJson === null) return '';
  const error = (responseJson as { readonly error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return '';
  const message = (error as { readonly message?: unknown }).message;
  return typeof message === 'string' ? message : '';
}
