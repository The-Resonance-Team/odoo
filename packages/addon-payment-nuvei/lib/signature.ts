// Pure port of `payment.provider._nuvei_calculate_signature`.
// Source: odoo-old/addons/payment_nuvei/models/payment_provider.py:63-77
// (pinned 67611077d3ee). The provider record, `ensure_one` and the secret-key
// field stay with the caller; the secret is a plain string here.

import { createHash } from 'node:crypto';

import { SIGNATURE_KEYS } from './constants';
import { constantTimeEqual, pythonStr } from './python';

/** The reasons `payment.utils.verify_signature` refuses a notification. */
export type SignatureFailure = 'missing-signature' | 'invalid-signature';

/**
 * Compute the Nuvei checksum of `data`.
 *
 * Incoming notifications sign only `SIGNATURE_KEYS`, in that order; outgoing
 * data signs every key in the mapping's insertion order. Values are joined with
 * no separator after the secret key, then hashed as UTF-8 SHA-256 (hex).
 */
export function calculateSignature(
  data: Readonly<Record<string, unknown>>,
  secretKey: string,
  incoming = true,
): string {
  const keys = incoming ? SIGNATURE_KEYS : Object.keys(data);
  const signData = keys.map((key) => pythonStr(Object.hasOwn(data, key) ? data[key] : '')).join('');
  return createHash('sha256').update(`${secretKey}${signData}`, 'utf8').digest('hex');
}

/**
 * `payment.utils.verify_signature` (odoo-old/addons/payment/utils.py:248-263):
 * a missing received signature fails as `missing-signature`, a mismatch as
 * `invalid-signature`, and a match returns null. Odoo raises Forbidden; the
 * caller maps the failure to its HTTP response.
 */
export function verifySignature(received: unknown, expected: string): SignatureFailure | null {
  if (!received) return 'missing-signature';
  if (!expected || !constantTimeEqual(String(received), expected)) return 'invalid-signature';
  return null;
}
