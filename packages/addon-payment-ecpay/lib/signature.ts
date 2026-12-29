// ECPay CheckMacValue signature.
// Source: Odoo 20 addons/payment_ecpay/models/payment_provider.py:40-75.

import { createHash } from 'node:crypto';

/**
 * Python's urllib.parse.quote_plus(str, safe=...) equivalent for UTF-8 strings.
 *
 * Spaces become '+'. Bytes outside unreserved (ALPHA / DIGIT / "-" / "." / "_" / "~")
 * and outside `safe` are percent-encoded as uppercase hex. This matches Python 3's
 * quote_plus used by ECPay's CheckMacValue calculation.
 */
export function quotePlus(value: string, safe = ''): string {
  const unreserved = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.~');
  for (const char of safe) unreserved.add(char);

  let out = '';
  const bytes = Buffer.from(value, 'utf8');
  for (const byte of bytes) {
    const char = String.fromCharCode(byte);
    if (char === ' ') {
      out += '+';
      continue;
    }
    if (unreserved.has(char)) {
      out += char;
      continue;
    }
    out += '%' + byte.toString(16).toUpperCase().padStart(2, '0');
  }
  return out;
}

/** A scalar value that can appear in an ECPay signed payload. */
export type EcpayScalar = string | number | boolean;

/**
 * Compute the ECPay CheckMacValue for the given data.
 *
 * Odoo `_ecpay_calculate_signature` (payment_provider.py:40-75):
 * 1. Sort entries by key lowercased.
 * 2. Build "HashKey={hashKey}&{k}={v}&...HashIV={hashIv}".
 * 3. quote_plus with safe "-_.!*()", then lowercase.
 * 4. SHA-256 hex digest, uppercased.
 */
export function computeEcpayCheckMacValue(
  data: Readonly<Record<string, EcpayScalar>>,
  credentials: { readonly hashKey: string; readonly hashIv: string },
): string {
  const ordered = Object.entries(data).sort(([a], [b]) => {
    const al = a.toLowerCase();
    const bl = b.toLowerCase();
    if (al < bl) return -1;
    if (al > bl) return 1;
    return 0;
  });

  const parts = [`HashKey=${credentials.hashKey}&`];
  for (const [key, value] of ordered) {
    parts.push(`${key}=${String(value)}&`);
  }
  parts.push(`HashIV=${credentials.hashIv}`);

  const encoded = quotePlus(parts.join(''), '-_.!*()').toLowerCase();
  return createHash('sha256').update(encoded, 'utf8').digest('hex').toUpperCase();
}
