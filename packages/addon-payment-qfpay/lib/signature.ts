// QFPay request and webhook signatures.
// Source: addons/payment_qfpay/models/payment_provider.py:57-78 (Odoo 20 @
// 67611077d3ee).

import { md5Hex } from './md5';

/** A value `_qfpay_calculate_signature` stringifies with Python `str()`. */
export type SignatureValue = string | number | boolean | bigint | null | undefined;

/** Flat request parameters, like the dicts QFPay API calls are sent with. */
export type SignaturePayload = Readonly<Record<string, SignatureValue>>;

// Python str() for the primitive values a QFPay payload holds. JS cannot
// distinguish 1 from 1.0, so an integral float stringifies as '1', not '1.0'.
function pythonString(value: Exclude<SignatureValue, null | undefined>): string {
  if (typeof value === 'boolean') {
    return value ? 'True' : 'False';
  }
  return String(value);
}

/**
 * `_qfpay_calculate_signature` (payment_provider.py:57-78), API branch: the
 * parameters sorted by key, empty values filtered out, joined in query
 * format. Python sorts strings by code point; JS `<` compares UTF-16 code
 * units; both agree on the ASCII keys QFPay uses.
 */
export function signingString(payload: SignaturePayload | null | undefined): string {
  return Object.entries(payload ?? {})
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(
      ([key, value]) =>
        [key, pythonString(value as Exclude<SignatureValue, null | undefined>)] as const,
    )
    .sort(([keyA, valueA], [keyB, valueB]) => {
      if (keyA !== keyB) return keyA < keyB ? -1 : 1;
      if (valueA === valueB) return 0;
      return valueA < valueB ? -1 : 1;
    })
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
}

function toBytes(payload: Uint8Array | string): Uint8Array {
  return typeof payload === 'string' ? new TextEncoder().encode(payload) : payload;
}

/**
 * `_qfpay_calculate_signature` (payment_provider.py:57-78): uppercase MD5 of
 * the signing string followed by the app key, both UTF-8 encoded. For a
 * webhook the signing string is the raw request body, not the parsed data.
 */
export function calculateSignature(
  payload: SignaturePayload | Uint8Array | string | null | undefined,
  appKey: string,
  isWebhook = false,
): string {
  let data: Uint8Array;
  if (isWebhook) {
    if (typeof payload !== 'string' && !(payload instanceof Uint8Array)) {
      throw new TypeError('a webhook signature is computed from the raw body');
    }
    data = toBytes(payload);
  } else {
    data = new TextEncoder().encode(signingString(payload as SignaturePayload));
  }
  const key = new TextEncoder().encode(appKey);
  const message = new Uint8Array(data.length + key.length);
  message.set(data);
  message.set(key, data.length);
  return md5Hex(message).toUpperCase();
}
