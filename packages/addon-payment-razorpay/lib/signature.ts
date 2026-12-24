// HMAC-SHA256 signatures for Razorpay redirect and webhook data.
// Source: addons/payment_razorpay/models/payment_provider.py:217-241 (Odoo 20
// @ 67611077d3ee). The secret and the data are plain values; where they come
// from (provider fields, HTTP request bytes) stays with the caller.
import { createHmac } from 'node:crypto';

/** The bytes or text Odoo signs. Webhook data is the raw request body. */
export type SignaturePayload = string | Uint8Array;

export function hmacSha256Hex(secret: string, message: SignaturePayload): string {
  return createHmac('sha256', secret).update(message).digest('hex');
}

export interface RedirectSignatureData {
  readonly razorpay_order_id: string;
  readonly razorpay_payment_id: string;
}

/**
 * `_razorpay_calculate_signature(data, is_redirect=True)` (payment_provider.py:
 * 217-241): HMAC of `order_id|payment_id` keyed with the provider key secret.
 */
export function calculateRedirectSignature(keySecret: string, data: RedirectSignatureData): string {
  return hmacSha256Hex(keySecret, `${data.razorpay_order_id}|${data.razorpay_payment_id}`);
}

/**
 * `_razorpay_calculate_signature(data, is_redirect=False)`: HMAC of the raw
 * webhook body keyed with the webhook secret. Without a webhook secret Odoo
 * logs a warning and returns None.
 */
export function calculateWebhookSignature(
  webhookSecret: string | null,
  data: SignaturePayload,
): string | null {
  if (!webhookSecret) return null;
  return hmacSha256Hex(webhookSecret, data);
}
