// Stripe webhook decisions.
// Source: Odoo 20 addons/payment_stripe/controllers/main.py:23-260.

import { toMajorCurrencyUnits, type CurrencyRef } from './amounts';
import { HANDLED_WEBHOOK_EVENTS } from './const';
import { hmacSha256Hex, timingSafeEqual } from './hmac';

/** The maximum age of a webhook notification, in seconds. main.py:28. */
export const WEBHOOK_AGE_TOLERANCE = 10 * 60;

/** Why a webhook signature was rejected. Odoo raises `Forbidden` for each case. */
export type WebhookSignatureFailureReason =
  | 'missing_secret'
  | 'missing_timestamp'
  | 'outdated'
  | 'missing_signature'
  | 'invalid_signature';

/** The result of `_verify_signature` (main.py:218-260). */
export type WebhookSignatureResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: WebhookSignatureFailureReason };

/**
 * Parse a `Stripe-Signature` header into its entries, like the dict built by
 * `dict([entry.split("=") for entry in header.split(",")])` (main.py:234-235).
 */
export function parseSignatureHeader(header: string | null): Readonly<Record<string, string>> {
  const entries: Record<string, string> = {};
  for (const entry of (header ?? '').split(',')) {
    const separator = entry.indexOf('=');
    if (separator === -1) continue;
    entries[entry.slice(0, separator)] = entry.slice(separator + 1);
  }
  return entries;
}

/**
 * `_verify_signature` (main.py:218-260): require the webhook secret, a timestamp no older
 * than the tolerance, and a `v1` signature matching HMAC-SHA256 of `timestamp.payload`.
 */
export function verifyWebhookSignature(input: {
  readonly payload: string;
  readonly signatureHeader: string | null;
  readonly webhookSecret: string | null;
  readonly now: number;
  readonly toleranceSeconds?: number;
}): WebhookSignatureResult {
  if (!input.webhookSecret) return { valid: false, reason: 'missing_secret' };
  const signatureData = parseSignatureHeader(input.signatureHeader);
  const eventTimestamp = Number.parseInt(signatureData.t ?? '0', 10);
  if (!eventTimestamp) return { valid: false, reason: 'missing_timestamp' };
  const tolerance = input.toleranceSeconds ?? WEBHOOK_AGE_TOLERANCE;
  if (input.now - eventTimestamp > tolerance) return { valid: false, reason: 'outdated' };
  const receivedSignature = signatureData.v1;
  if (!receivedSignature) return { valid: false, reason: 'missing_signature' };
  const expectedSignature = hmacSha256Hex(
    input.webhookSecret,
    `${eventTimestamp}.${input.payload}`,
  );
  if (!timingSafeEqual(receivedSignature, expectedSignature)) {
    return { valid: false, reason: 'invalid_signature' };
  }
  return { valid: true };
}

/** A Stripe webhook event, reduced to the fields the port reads. */
export interface StripeWebhookEvent {
  readonly type: string;
  readonly data?: { readonly object?: Readonly<Record<string, unknown>> };
}

/** Which controller branch a webhook event takes (main.py:101-180). */
export type WebhookEventKind =
  | 'payment_intent'
  | 'setup_intent'
  | 'refund_created'
  | 'refund_updated'
  | 'ignored';

/** The routing decision for a webhook event. */
export interface WebhookEventPlan {
  readonly handled: boolean;
  readonly kind: WebhookEventKind;
  readonly reference: string | null;
  readonly objectId: string | null;
}

/**
 * `stripe_webhook` routing (main.py:101-110): only handled event types are processed, and
 * the Stripe object's description is the merchant reference while its id identifies it.
 */
export function planWebhookEvent(event: StripeWebhookEvent): WebhookEventPlan {
  if (!HANDLED_WEBHOOK_EVENTS.includes(event.type)) {
    return { handled: false, kind: 'ignored', reference: null, objectId: null };
  }
  const stripeObject = event.data?.object ?? {};
  const kind: WebhookEventKind = event.type.startsWith('payment_intent')
    ? 'payment_intent'
    : event.type.startsWith('setup_intent')
      ? 'setup_intent'
      : event.type === 'charge.refunded'
        ? 'refund_created'
        : event.type === 'charge.refund.updated'
          ? 'refund_updated'
          : 'ignored';
  return {
    handled: true,
    kind,
    reference: typeof stripeObject.description === 'string' ? stripeObject.description : null,
    objectId: typeof stripeObject.id === 'string' ? stripeObject.id : null,
  };
}

/** `_include_payment_intent_in_payment_data` (main.py:183-188). */
export function includePaymentIntentInPaymentData(
  paymentIntent: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return { payment_intent: paymentIntent, payment_method: paymentIntent.payment_method ?? null };
}

/** `_include_setup_intent_in_payment_data` (main.py:190-195). */
export function includeSetupIntentInPaymentData(
  setupIntent: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return { setup_intent: setupIntent, payment_method: setupIntent.payment_method ?? null };
}

/** `_include_refund_in_payment_data` (main.py:197-199). */
export function includeRefundInPaymentData(
  refund: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return { refund };
}

/** A Stripe refund object, reduced to the fields the port reads. */
export interface StripeRefundLike {
  readonly id?: string;
  readonly amount?: number;
}

/** A Stripe charge object, reduced to the fields the port reads. */
export interface StripeChargeLike {
  readonly id?: string;
  readonly captured?: boolean;
  readonly refunds?: {
    readonly data?: readonly StripeRefundLike[];
    readonly has_more?: boolean;
  };
}

/**
 * The captured check in the `charge.refunded` branch (main.py:151-154): an authorized then
 * voided charge is not captured and its event is not processed.
 */
export function shouldProcessRefundEvent(charge: StripeChargeLike): boolean {
  return charge.captured === true;
}

/**
 * The refunds of a charge that no refund transaction has processed yet (main.py:164-176).
 * Odoo also matches refunds of capture transactions, as grandchildren of the source.
 */
export function unprocessedRefunds(
  refunds: readonly StripeRefundLike[],
  processedRefundIds: ReadonlySet<string>,
): StripeRefundLike[] {
  return refunds.filter((refund) => refund.id != null && !processedRefundIds.has(refund.id));
}

/** A refunds list page request (main.py:155-163). */
export interface RefundPageRequest {
  readonly charge: string;
  readonly starting_after: string;
  readonly limit: number;
}

/**
 * The next refunds page request while the charge's refunds list has more entries
 * (main.py:155-163).
 */
export function nextRefundPageRequest(charge: StripeChargeLike): RefundPageRequest | null {
  const refunds = charge.refunds?.data ?? [];
  const lastRefund = refunds[refunds.length - 1];
  if (!charge.refunds?.has_more || !charge.id || !lastRefund?.id) return null;
  return { charge: charge.id, starting_after: lastRefund.id, limit: 100 };
}

/** A transaction node as the refund matching walks it (main.py:164-176). */
export interface ChildTransactionNode {
  readonly operation: string;
  readonly providerReference: string | null;
  readonly children?: readonly ChildTransactionNode[];
}

/**
 * The provider references of refund transactions already created for a source, including
 * refunds of one level of capture children (main.py:164-176).
 */
export function collectProcessedRefundIds(children: readonly ChildTransactionNode[]): Set<string> {
  const ids = new Set<string>();
  const collect = (node: ChildTransactionNode): void => {
    if (node.operation === 'refund' && node.providerReference) ids.add(node.providerReference);
  };
  for (const child of children) {
    collect(child);
    for (const grandchild of child.children ?? []) collect(grandchild);
  }
  return ids;
}

/** `_create_refund_tx_from_refund` amount conversion (main.py:201-215). */
export function refundTransactionAmount(refundAmountMinor: number, currency: CurrencyRef): number {
  return toMajorCurrencyUnits(refundAmountMinor, currency);
}
