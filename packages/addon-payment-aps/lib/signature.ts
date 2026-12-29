// Signature helpers of Odoo 20 payment_aps (payment_provider.py:63-75) and
// the signature verification decision they feed (payment/utils.py:248-263).

import { createHash, timingSafeEqual } from 'node:crypto';

/** Values Odoo f-string-formats into the signed string. */
export type SignatureData = Readonly<Record<string, string | number>>;

export interface SignatureKeys {
  readonly request: string;
  readonly response: string;
}

/**
 * The key choice of `_aps_calculate_signature`: the response phrase for an
 * incoming (APS to Odoo) message, the request phrase for an outgoing one.
 */
export function signatureKey(keys: SignatureKeys, incoming: boolean): string {
  return incoming ? keys.response : keys.request;
}

/**
 * `_aps_calculate_signature` (payment_provider.py:63-75): sort the data by
 * key, join `k=v` pairs except `signature`, wrap in the key and hash SHA-256.
 */
export function calculateSignature(data: SignatureData, key: string): string {
  const signData = Object.keys(data)
    .filter((name) => name !== 'signature')
    .sort()
    .map((name) => `${name}=${data[name]}`)
    .join('');
  return createHash('sha256').update(`${key}${signData}${key}`, 'utf8').digest('hex');
}

export type SignatureCheck = 'valid' | 'missing' | 'invalid';

/**
 * The decision of `payment_utils.verify_signature` (payment/utils.py:248-263):
 * a missing received signature, then a missing or mismatching expected one.
 * Odoo raises `Forbidden`; the caller does that.
 */
export function checkSignature(
  received: string | null | undefined,
  expected: string | null | undefined,
): SignatureCheck {
  if (!received) return 'missing';
  if (!expected || !signaturesEqual(received, expected)) return 'invalid';
  return 'valid';
}

// hmac.compare_digest equivalent: equal lengths compared in constant time.
function signaturesEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'utf8');
  const rightBytes = Buffer.from(right, 'utf8');
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}
