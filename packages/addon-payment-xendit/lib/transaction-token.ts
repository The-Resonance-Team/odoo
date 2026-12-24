// Tokenization and pending-3DS decisions of Xendit payment transactions.
// Source: odoo-old/addons/payment_xendit/models/payment_transaction.py (pinned 67611077d3ee).
//
// The API requests, logging and record writes are the caller's; these functions decide what to
// request and which URL to follow.

import { V3_TOKEN_ID_PREFIX } from './const';
import type { XenditPayload } from './transaction-payloads';

function getCardDetails(paymentData: XenditPayload | null | undefined): XenditPayload | null {
  const channelProperties = paymentData?.channel_properties;
  if (typeof channelProperties !== 'object' || channelProperties === null) {
    return null;
  }
  const cardDetails = (channelProperties as XenditPayload).card_details;
  return typeof cardDetails === 'object' && cardDetails !== null
    ? (cardDetails as XenditPayload)
    : null;
}

/**
 * _extract_token_values (467-512): the masked card number is not in session or payment request
 * data, so the payment token must be fetched when the card details are missing.
 */
export function needsPaymentTokenFetch(paymentData: XenditPayload): boolean {
  return getCardDetails(paymentData) === null;
}

export interface TokenValues {
  readonly paymentDetails: string;
  readonly providerRef: string;
}

/**
 * _extract_token_values (467-512): the token values for the saved card. `fetchedTokenData` is
 * the `v3/payment_tokens/{id}` response used when the payment data has no card details.
 * Returns `null` when the payment data carries no token id (Odoo warns and returns {}).
 */
export function extractTokenValues(
  paymentData: XenditPayload,
  fetchedTokenData?: XenditPayload | null,
): TokenValues | null {
  const paymentTokenId = paymentData.payment_token_id;
  if (typeof paymentTokenId !== 'string' || !paymentTokenId) {
    return null;
  }
  const cardDetails = getCardDetails(paymentData) ?? getCardDetails(fetchedTokenData) ?? {};
  const maskedCard =
    typeof cardDetails.masked_card_number === 'string' ? cardDetails.masked_card_number : '';
  return {
    paymentDetails: maskedCard ? maskedCard.slice(-4) : '****',
    providerRef: paymentTokenId,
  };
}

export type PendingAuthenticationPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'redirect'; readonly url: string }
  | { readonly kind: 'fetch'; readonly paymentRequestId: string };

export interface PendingAuthenticationInput {
  /** The transaction state. */
  readonly state: string;
  /** `token.provider_ref`, or null when the transaction has no token. */
  readonly tokenProviderRef?: string | null;
  /**
   * The payload of the last recorded payment data, or null when none was recorded. The charge
   * response sent earlier in the same request is recorded but not yet processed, so neither the
   * state nor the provider reference reflect it yet.
   */
  readonly paymentDataPayload?: XenditPayload | null;
  readonly providerReference?: string | null;
}

/**
 * _xendit_get_pending_authentication_url (47-93): decide whether a token payment needs a 3DS
 * redirect. Legacy (v2) tokens have no `v3/payment_requests` counterpart to look up.
 */
export function planPendingAuthentication(
  input: PendingAuthenticationInput,
): PendingAuthenticationPlan {
  if (input.state !== 'draft' && input.state !== 'pending') {
    return { kind: 'none' };
  }
  if (!input.tokenProviderRef || !input.tokenProviderRef.startsWith(V3_TOKEN_ID_PREFIX)) {
    return { kind: 'none' };
  }
  const paymentData = input.paymentDataPayload ?? {};
  // `dict.get('status', 'REQUIRES_ACTION')`: the default only applies to a missing key.
  const status = 'status' in paymentData ? paymentData.status : 'REQUIRES_ACTION';
  if (status !== 'REQUIRES_ACTION') {
    return { kind: 'none' };
  }
  const actions = Array.isArray(paymentData.actions) ? paymentData.actions : [];
  if (actions.length === 0) {
    const paymentRequestId =
      (typeof paymentData.payment_request_id === 'string' && paymentData.payment_request_id) ||
      input.providerReference ||
      null;
    if (!paymentRequestId) {
      return { kind: 'none' };
    }
    return { kind: 'fetch', paymentRequestId };
  }
  const url = findRedirectCustomerUrl(actions);
  return url ? { kind: 'redirect', url } : { kind: 'none' };
}

/** The `REDIRECT_CUSTOMER` action value, if any (:88-92). */
export function findRedirectCustomerUrl(actions: readonly unknown[]): string | null {
  for (const action of actions) {
    if (typeof action !== 'object' || action === null) continue;
    const record = action as XenditPayload;
    if (record.type === 'REDIRECT_CUSTOMER' && typeof record.value === 'string') {
      return record.value;
    }
  }
  return null;
}

/**
 * The remaining steps after a `fetch` plan: Odoo re-checks the status of the fetched payment
 * request and only then reads its actions (:77-92). A failed GET is the caller's to log.
 */
export function resolveFetchedAuthenticationUrl(fetchedData: XenditPayload): string | null {
  if (fetchedData.status !== 'REQUIRES_ACTION') {
    return null;
  }
  const actions = Array.isArray(fetchedData.actions) ? fetchedData.actions : [];
  return findRedirectCustomerUrl(actions);
}
