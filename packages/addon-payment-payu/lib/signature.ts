// Pure port of the PayU signature helpers.
// Source: payment_payu/models/payment_provider.py:102-116 (pinned
// 67611077d3ee) and the signature check of controllers/main.py:40-42,56-58
// (payment/utils.py verify_signature).
import { createHash } from 'node:crypto';

import { PAYU_SIGNATURE_KEYS, type PayuSignatureDirection } from './constants';

/** A value as PayU sends it in a flat form payload. */
export type PayuSignatureValue = string | number | boolean | null | undefined;

export type PayuSignatureData = Readonly<Record<string, PayuSignatureValue>>;

/**
 * str() of one value, as `_payu_generate_signature` does
 * (payment_provider.py:115). `undefined` is a missing key, which Python's
 * dict.get returns as ""; `null` is a present None, which Python stringifies
 * as "None". Booleans follow Python's "True"/"False". JS cannot tell an int
 * from a float, so pass the exact PayU string for amounts.
 */
function toPayuSignatureString(value: PayuSignatureValue): string {
  if (value === undefined) {
    return '';
  }
  if (value === null) {
    return 'None';
  }
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  return String(value);
}

/**
 * The string hashed by `_payu_generate_signature`: the salt is injected into
 * the payment data (overriding any salt field), then the direction's keys are
 * joined with "|", missing keys as "".
 */
function buildPayuSignatureString(
  paymentData: PayuSignatureData,
  salt: string,
  direction: PayuSignatureDirection,
): string {
  const data: Record<string, PayuSignatureValue> = { ...paymentData, salt };
  const keys: readonly string[] = PAYU_SIGNATURE_KEYS[direction];
  return keys.map((field) => toPayuSignatureString(data[field])).join('|');
}

export interface PayuSignatureOptions {
  /** The provider's payu_merchant_salt. */
  readonly salt: string;
  /** True for PayU -> Odoo data; false (the default) for Odoo -> PayU. */
  readonly incoming?: boolean;
}

/**
 * `_payu_generate_signature` (payment_provider.py:102-116): the lowercase
 * hex SHA-512 of the joined signature string.
 */
export function generatePayuSignature(
  paymentData: PayuSignatureData,
  options: PayuSignatureOptions,
): string {
  const direction: PayuSignatureDirection = options.incoming ? 'incoming' : 'outgoing';
  const signatureString = buildPayuSignatureString(paymentData, options.salt, direction);
  return createHash('sha512').update(signatureString, 'utf8').digest('hex').toLowerCase();
}

export type PayuSignatureCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'missing' | 'invalid' };

/** Constant-time string comparison, like Odoo's consteq. */
function constantTimeEquals(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * The decision of `payment_utils.verify_signature` in the PayU controllers
 * (main.py:40-42,56-58): a missing received signature is 'missing', a
 * mismatch is 'invalid'. Odoo raises Forbidden in both cases; the caller
 * decides what to do with the reason.
 */
export function checkPayuSignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string,
): PayuSignatureCheck {
  if (!receivedSignature) {
    return { ok: false, reason: 'missing' };
  }
  if (!expectedSignature || !constantTimeEquals(receivedSignature, expectedSignature)) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true };
}
