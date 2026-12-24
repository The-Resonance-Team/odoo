// Pure port of the Odoo 20 payment_adyen webhook helpers.
// Sources:
//   odoo-old/addons/payment_adyen/controllers/main.py:243-336
//     (result-code reshaping and `_compute_signature`)
// The HTTP route, signature comparison, transaction lookup and `_record`
// stay with the caller.

import { createHmac } from 'node:crypto';

import type { AdyenPaymentData } from './types';

/** The payload fields Adyen signs. */
export interface SignaturePayload {
  readonly pspReference?: unknown;
  readonly originalReference?: unknown;
  readonly merchantAccountCode?: unknown;
  readonly merchantReference?: unknown;
  readonly amount?: { readonly value?: unknown; readonly currency?: unknown } | null;
  readonly eventCode?: unknown;
  readonly success?: unknown;
}

/** `_to_escaped_string` (main.py:305-325): escape `\` and `:`, stringify the rest.
 *
 * Booleans use Python's `str` spelling (`True`/`False`); numbers use
 * JavaScript's spelling.
 */
export function escapeSignatureValue(value: unknown): string {
  if (typeof value === 'string') {
    return value.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  }
  if (value == null) return '';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

// binascii.a2b_hex rejects non-hex input and odd lengths; Buffer.from would
// silently truncate, so validate first.
function decodeHmacKey(hmacKey: string): Uint8Array {
  if (hmacKey.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hmacKey)) {
    throw new Error('Non-hexadecimal digit found in the HMAC key');
  }
  const bytes = new Uint8Array(hmacKey.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hmacKey.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/** `_compute_signature` (main.py:288-336): HMAC-SHA256, Base64 encoded. */
export function computeSignature(payload: SignaturePayload, hmacKey: string): string {
  const amount = payload.amount ?? {};
  const signatureValues = [
    payload.pspReference,
    payload.originalReference,
    payload.merchantAccountCode,
    payload.merchantReference,
    amount.value,
    amount.currency,
    payload.eventCode,
    payload.success,
  ];
  const signingString = signatureValues.map(escapeSignatureValue).join(':');
  return createHmac('sha256', decodeHmacKey(hmacKey))
    .update(signingString, 'utf8')
    .digest('base64');
}

/** The `resultCode` the webhook assigns, or null to skip the notification. */
export function getWebhookResultCode(eventCode: string, success: boolean): string | null {
  if (eventCode === 'AUTHORISATION' && success) return 'Authorised';
  if (eventCode === 'CANCELLATION') return success ? 'Cancelled' : 'Error';
  if (eventCode === 'REFUND' || eventCode === 'CAPTURE') return success ? 'Authorised' : 'Error';
  // The capture failed after a successful capture notification.
  if (eventCode === 'CAPTURE_FAILED' && success) return 'Error';
  return null; // Unsupported event codes and failed events are skipped.
}

export interface ShapedWebhookPaymentData extends AdyenPaymentData {
  readonly resultCode: string;
}

/** The webhook's per-notification reshape (main.py:262-282). */
export function reshapeWebhookPaymentData(
  paymentData: AdyenPaymentData,
): ShapedWebhookPaymentData | null {
  const eventCode = paymentData.eventCode;
  if (eventCode == null) throw new Error("KeyError: 'eventCode'");
  const resultCode = getWebhookResultCode(eventCode, paymentData.success === 'true');
  if (resultCode === null) return null;
  return { ...paymentData, resultCode };
}
