// Webhook and return-URL decisions of the Xendit controller.
// Source: odoo-old/addons/payment_xendit/controllers/main.py (pinned 67611077d3ee).
//
// HTTP request parsing, signature verification, searches and redirects are the caller's.

import { XENDIT_PROVIDER_CODE } from './const';
import type { XenditPayload } from './transaction-payloads';

export interface WebhookEnvelope {
  /** The envelope event, e.g. 'payment_token.activation', or null for unwrapped data. */
  readonly event: string | null;
  readonly data: XenditPayload;
}

/**
 * xendit_webhook (32-58): real webhooks are wrapped in a `{event, data}` envelope; unwrap them
 * before processing. Non-object data is kept as an empty payload, as it carries no fields Odoo
 * could read.
 */
export function unwrapWebhookData(payload: XenditPayload): WebhookEnvelope {
  if (!('event' in payload) || !('data' in payload)) {
    return { event: null, data: payload };
  }
  const event = typeof payload.event === 'string' ? payload.event : null;
  const data = payload.data;
  return {
    event,
    data: typeof data === 'object' && data !== null ? (data as XenditPayload) : {},
  };
}

/**
 * `odoo.tools.str2bool` (odoo/tools/misc.py:439-467), as used by the return route
 * (controllers/main.py:60-83). A non-string value falls back to the default; unknown strings do
 * too, or raise without a default.
 */
export function strToBool(value: unknown, defaultValue: boolean | null = null): boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value !== 'string') {
    if (defaultValue === null) {
      throw new Error('Use 0/1/yes/no/true/false/on/off');
    }
    return defaultValue;
  }
  const lower = value.toLowerCase();
  if (['y', 'yes', '1', 'true', 't', 'on'].includes(lower)) {
    return true;
  }
  if (['n', 'no', '0', 'false', 'f', 'off'].includes(lower)) {
    return false;
  }
  if (defaultValue === null) {
    throw new Error('Use 0/1/yes/no/true/false/on/off');
  }
  return defaultValue;
}

/** The first guard of the return route: a successful return with an access token. */
export function isSuccessfulReturn(params: {
  readonly success?: unknown;
  readonly accessToken?: string | null;
}): boolean {
  return Boolean(params.accessToken) && strToBool(params.success, false);
}

export interface ReturnTransactionLookup {
  readonly providerCode: string;
  readonly reference: string;
  readonly states: readonly string[];
  readonly limit: 1;
}

/** The search the return route performs for the transaction (controllers/main.py:65-74). */
export function getReturnTransactionLookup(txRef: string): ReturnTransactionLookup {
  return {
    providerCode: XENDIT_PROVIDER_CODE,
    reference: txRef,
    states: ['draft', 'pending'],
    limit: 1,
  };
}

export type ReturnPlan =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'mark-pending'; readonly reference: string };

export interface ReturnHandlingInput {
  /** The transaction found for the return reference, if any. */
  readonly transaction?: { readonly reference: string; readonly state: string } | null;
  /** `payment.utils.check_access_token(access_token, tx_ref, amount)`. */
  readonly accessTokenValid: boolean;
  /** Whether `_xendit_sync_from_provider()` fetched and recorded the status. */
  readonly synced: boolean;
}

/**
 * xendit_return (59-83): after a successful, authenticated return, a failed status sync leaves a
 * draft transaction pending; a successful sync already recorded the real status.
 */
export function planReturnHandling(input: ReturnHandlingInput): ReturnPlan {
  const transaction = input.transaction;
  if (!transaction || !input.accessTokenValid) {
    return { kind: 'ignore' };
  }
  if (!input.synced && transaction.state === 'draft') {
    return { kind: 'mark-pending', reference: transaction.reference };
  }
  return { kind: 'ignore' };
}
