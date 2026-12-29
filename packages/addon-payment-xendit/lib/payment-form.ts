// Pure decision of the Xendit payment form patch.
// Source: odoo-old/addons/payment_xendit/static/src/interactions/payment_form.js:20-38
// (pinned 67611077d3ee).
//
// The browser navigation and the `super` call for other providers stay with the caller.

import { XENDIT_PROVIDER_CODE } from './const';

export interface TokenFlowInput {
  readonly providerCode: string;
  readonly processingValues: { readonly pending_authentication_url?: unknown };
}

/**
 * _processTokenFlow (20-38): a token payment that requires 3-D Secure authentication is
 * redirected to the authentication URL instead of the default token flow.
 */
export function shouldRedirectToAuthenticationUrl(input: TokenFlowInput): boolean {
  return (
    input.providerCode === XENDIT_PROVIDER_CODE &&
    Boolean(input.processingValues.pending_authentication_url)
  );
}

/**
 * The URL to navigate to, or `null` when it is not a valid http(s) URL. Odoo builds the URL
 * against the current page and only accepts http(s); a malformed URL raises there, and is
 * rejected here.
 */
export function resolveAuthenticationUrl(rawUrl: unknown, baseHref: string): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl) {
    return null;
  }
  try {
    const url = new URL(rawUrl, baseHref);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** The combined decision: navigate to this URL, or follow the default token flow. */
export function getAuthenticationNavigation(
  input: TokenFlowInput & { baseHref: string },
): string | null {
  if (!shouldRedirectToAuthenticationUrl(input)) {
    return null;
  }
  return resolveAuthenticationUrl(
    input.processingValues.pending_authentication_url,
    input.baseHref,
  );
}
