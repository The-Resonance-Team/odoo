// Pure ports of Odoo 20 pos_sumup webhook routing.
// Source: odoo-old/addons/pos_sumup/controllers/webhook.py (pinned 67611077d3ee)
//   notification :22-58
//
// The HTTP route, JSON parsing, hash verification, ORM lookup and bus notify
// are the caller's. This module classifies the notification outcome.

import { SUMUP_BUS_CHANNEL } from './constants';

export interface WebhookBody {
  readonly payload?: unknown;
  readonly [key: string]: unknown;
}

/** Extract the payload object passed to the bus, defaulting to {} (Odoo: `or {}`). */
export function extractWebhookPayload(body: unknown): unknown {
  if (!body || typeof body !== 'object') return {};
  const payload = (body as Record<string, unknown>).payload;
  return payload ?? {};
}

export interface DecodedSumupToken {
  readonly paymentMethodId: number;
}

/**
 * Read the payment method id from a verified hash_sign payload. Returns null
 * when the payload does not carry a numeric id.
 */
export function readNotificationToken(tokenPayload: unknown): DecodedSumupToken | null {
  if (!tokenPayload || typeof tokenPayload !== 'object') return null;
  const id = (tokenPayload as Record<string, unknown>).payment_method_id;
  return typeof id === 'number' && Number.isFinite(id) ? { paymentMethodId: id } : null;
}

export type WebhookRouteDecision =
  | { readonly kind: 'reject'; readonly reason: 'invalid-token'; readonly log: string }
  | { readonly kind: 'reject'; readonly reason: 'unknown-payment-method'; readonly log: string }
  | {
      readonly kind: 'notify';
      readonly paymentMethodId: number;
      readonly channel: typeof SUMUP_BUS_CHANNEL;
      readonly payload: unknown;
    };

export interface WebhookPaymentMethod {
  readonly exists: boolean;
  readonly provider: string | null | undefined;
}

/**
 * Decide what the webhook does. Odoo verifies the signed token first; an
 * invalid/missing token is logged and ignored. A valid token that resolves to
 * no SumUp payment method is logged (with the payload's client_transaction_id)
 * and ignored. Otherwise the payload is sent on SUMUP_LATEST_RESPONSE.
 */
export function routeWebhookNotification(input: {
  readonly body: unknown;
  readonly tokenValid: boolean;
  readonly decoded: DecodedSumupToken | null;
  readonly paymentMethod: WebhookPaymentMethod | null;
}): WebhookRouteDecision {
  const payload = extractWebhookPayload(input.body);
  if (!input.tokenValid || !input.decoded) {
    return {
      kind: 'reject',
      reason: 'invalid-token',
      log: 'Received an unexpected SumUp notification',
    };
  }
  const pm = input.paymentMethod;
  if (!pm || !pm.exists || pm.provider !== 'sumup') {
    return {
      kind: 'reject',
      reason: 'unknown-payment-method',
      log: 'Received a SumUp notification for an unknown payment method',
    };
  }
  return {
    kind: 'notify',
    paymentMethodId: input.decoded.paymentMethodId,
    channel: SUMUP_BUS_CHANNEL,
    payload,
  };
}
