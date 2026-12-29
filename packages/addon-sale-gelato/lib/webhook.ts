// Pure port of the Gelato webhook decisions of the sale_gelato controller
// (odoo-old/addons/sale_gelato/controllers/main.py). The HTTP route, the
// signature header, the chatter and the mail template stay with the caller.

import { GELATO_WEBHOOK_EVENT } from './constants';

export interface GelatoWebhookFulfillment {
  readonly trackingUrl: string;
  readonly trackingCode: string;
}

export interface GelatoWebhookItem {
  readonly fulfillments: readonly GelatoWebhookFulfillment[];
}

export interface GelatoWebhookEventData {
  readonly event: string;
  readonly orderReferenceId?: unknown;
  readonly fulfillmentStatus?: string | null;
  readonly comment?: string | null;
  readonly items?: readonly GelatoWebhookItem[];
}

/** Python `int(orderReferenceId)`: numbers truncate, integer strings parse, anything else fails. */
export function parseGelatoOrderReferenceId(value: unknown): number | null {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^[+-]?\d(?:_?\d)*$/.test(trimmed)) return null;
  return Number.parseInt(trimmed.replace(/_/g, ''), 10);
}

export type GelatoSignatureCheck = 'valid' | 'missing-secret' | 'invalid';

/**
 * `_verify_notification_signature` (main.py:101-122): a missing secret and a
 * mismatch are both refused. `hmac.compare_digest`'s timing guarantee is not
 * ported; the caller should compare in constant time.
 */
export function checkGelatoWebhookSignature(
  receivedSignature: string,
  expectedSignature: string | null | undefined,
): GelatoSignatureCheck {
  if (!expectedSignature) return 'missing-secret';
  return receivedSignature === expectedSignature ? 'valid' : 'invalid';
}

/** `_extract_tracking_data` (main.py:124-138): the first tracking code wins per URL. */
export function extractGelatoTrackingData(
  items: readonly GelatoWebhookItem[],
): Readonly<Record<string, string>> {
  const tracking = new Map<string, string>();
  for (const item of items) {
    for (const fulfillment of item.fulfillments) {
      if (!tracking.has(fulfillment.trackingUrl)) {
        tracking.set(fulfillment.trackingUrl, fulfillment.trackingCode);
      }
    }
  }
  return Object.fromEntries(tracking);
}

export type GelatoWebhookPlan =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'discard'; readonly reason: 'test-notification' | 'unknown-order' }
  | { readonly kind: 'none' }
  | { readonly kind: 'post-message'; readonly message: string }
  | { readonly kind: 'cancel-order'; readonly message: string }
  | {
      readonly kind: 'send-status-email';
      readonly delivered: boolean;
      readonly trackingData: Readonly<Record<string, string>>;
    };

/**
 * `gelato_webhook` (main.py:19-99): the branch after the event, the order
 * lookup and the signature check. `orderExists` is the sudo browse/exists.
 */
export function planGelatoWebhook(input: {
  readonly eventData: GelatoWebhookEventData;
  readonly orderExists: boolean;
  readonly orderDisplayName: string;
}): GelatoWebhookPlan {
  const eventData = input.eventData;
  if (eventData.event !== GELATO_WEBHOOK_EVENT) return { kind: 'ignore' };
  if (parseGelatoOrderReferenceId(eventData.orderReferenceId) === null) {
    return { kind: 'discard', reason: 'test-notification' };
  }
  if (!input.orderExists) return { kind: 'discard', reason: 'unknown-order' };
  switch (eventData.fulfillmentStatus) {
    case 'failed':
      return {
        kind: 'post-message',
        message: `Gelato could not proceed with the fulfillment of order ${input.orderDisplayName}: ${eventData.comment ?? ''}`,
      };
    case 'canceled':
      return {
        kind: 'cancel-order',
        message: `Gelato has canceled order ${input.orderDisplayName}.`,
      };
    case 'in_transit':
      return {
        kind: 'send-status-email',
        delivered: false,
        trackingData: extractGelatoTrackingData(eventData.items ?? []),
      };
    case 'delivered':
      return { kind: 'send-status-email', delivered: true, trackingData: {} };
    case 'returned':
      return {
        kind: 'post-message',
        message: `Gelato has returned order ${input.orderDisplayName}.`,
      };
    default:
      return { kind: 'none' };
  }
}
