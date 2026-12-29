// Pure parts of the Worldline controllers of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/controllers/main.py and
// payment/utils.py `verify_signature` (pinned 67611077d3ee). The HTTP
// request, the transaction search, the Forbidden response and `_record` stay
// with the caller.

import { createHmac, timingSafeEqual } from 'node:crypto';

import { PROVIDER_CODE } from './const';
import type { JsonObject } from './notification';

export interface ProviderLike {
  readonly code: string;
}

/**
 * `worldline_return_from_checkout` guard: the provider id must resolve to an
 * existing Worldline provider, or the controller raises Forbidden.
 */
export function isValidWorldlineProvider(provider: ProviderLike | null | undefined): boolean {
  return provider !== null && provider !== undefined && provider.code === PROVIDER_CODE;
}

/** `checkout_session_data.get("createdPaymentOutput", {})`. */
export function extractCreatedPaymentOutput(checkoutSessionData: JsonObject): JsonObject {
  const output = checkoutSessionData.createdPaymentOutput;
  return output !== null && typeof output === 'object' && !Array.isArray(output)
    ? (output as JsonObject)
    : {};
}

/**
 * The expected `X-GCS-Signature`: base64 HMAC-SHA256 of the raw request body
 * keyed with the provider's webhook secret.
 */
export function computeWebhookSignature(
  webhookSecret: string,
  requestData: string | Uint8Array,
): string {
  return createHmac('sha256', webhookSecret).update(requestData).digest('base64');
}

/**
 * `payment_utils.verify_signature`: whether the received signature matches.
 * A missing or empty signature, or an empty expected one, never matches.
 */
export function verifySignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string,
): boolean {
  if (!receivedSignature || !expectedSignature) return false;
  const received = Buffer.from(receivedSignature);
  const expected = Buffer.from(expectedSignature);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
