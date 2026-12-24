// Pure ports of payment_redsys's controller constants and notification
// decisions (controllers/main.py:16-61). HTTP routing, redirects, the
// transaction search and _record stay with the caller.

import { decodeMerchantParameters } from './encoding';

export const RETURN_URL = '/payment/redsys/return';
export const WEBHOOK_URL = '/payment/redsys/webhook';

export interface EncodedNotification {
  readonly Ds_MerchantParameters?: string;
  readonly Ds_Signature?: string;
}

/** The `json.loads(base64.b64decode(...))` of a notification (main.py:27,49). */
export function decodeNotification(encodedData: EncodedNotification): Record<string, unknown> {
  if (encodedData.Ds_MerchantParameters === undefined) {
    throw new TypeError('Ds_MerchantParameters is missing from the notification.');
  }
  return decodeMerchantParameters(encodedData.Ds_MerchantParameters);
}

/**
 * `payment.utils.verify_signature` (payment/utils.py:248-261) as a boolean:
 * a missing received or expected signature never matches, and equal strings
 * match in constant time. Odoo raises Forbidden; the caller decides.
 */
export function signaturesMatch(
  received: string | null | undefined,
  expected: string | null | undefined,
): boolean {
  if (!received || !expected) return false;
  let difference = received.length ^ expected.length;
  const length = Math.max(received.length, expected.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (received.charCodeAt(index) || 0) ^ (expected.charCodeAt(index) || 0);
  }
  return difference === 0;
}
