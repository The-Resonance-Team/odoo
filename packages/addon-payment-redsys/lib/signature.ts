// Pure port of Redsys's request signature
// (payment_redsys/models/payment_provider.py:72-92). The provider record, the
// request and the secret-key storage stay with the caller.
//
// The key is the provider's Base64-encoded secret; the transaction reference is
// 3DES-CBC-encrypted with a zero IV to derive the HMAC key, and the HMAC-SHA256
// of the Base64 merchant parameters is returned URL-safe Base64.

import { createCipheriv, createHmac } from 'node:crypto';

const TRIPLE_DES_ALGORITHM = 'des-ede3-cbc';
const ORDER_MINIMUM_BYTES = 16;
const DES_BLOCK_BYTES = 8;
const ZERO_IV = Buffer.alloc(DES_BLOCK_BYTES);

/**
 * `cryptography`'s TripleDES accepts 64-, 128- and 192-bit keys; OpenSSL's
 * des-ede3-cbc wants 24 bytes. A 128-bit key is two-key 3DES (K1 K2 K1) and a
 * 64-bit key is single DES (K1 K1 K1).
 */
function normalizeTripleDesKey(decodedKey: Buffer): Buffer {
  if (decodedKey.length === 24) return decodedKey;
  if (decodedKey.length === 16) return Buffer.concat([decodedKey, decodedKey.subarray(0, 8)]);
  if (decodedKey.length === 8) return Buffer.concat([decodedKey, decodedKey, decodedKey]);
  throw new Error('Invalid TripleDES key size: expected 8, 16 or 24 bytes.');
}

function deriveSignatureKey(reference: string, decodedKey: Buffer): Buffer {
  const order = Buffer.from(reference, 'utf8');
  const padded =
    order.length < ORDER_MINIMUM_BYTES
      ? Buffer.concat([order, Buffer.alloc(ORDER_MINIMUM_BYTES - order.length)])
      : order;
  // Odoo calls update() on one encryptor and finalize() on another
  // (payment_provider.py:86-88), so only complete 8-byte blocks are returned.
  const completeBytes = padded.length - (padded.length % DES_BLOCK_BYTES);
  const cipher = createCipheriv(TRIPLE_DES_ALGORITHM, normalizeTripleDesKey(decodedKey), ZERO_IV);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(padded.subarray(0, completeBytes)), cipher.final()]);
}

/**
 * `_redsys_calculate_signature` (payment_provider.py:72-92): URL-safe Base64
 * (with padding) of HMAC-SHA256 over the merchant parameters, keyed with the
 * 3DES-encrypted reference.
 */
export function calculateSignature(
  merchantParameters: string,
  reference: string,
  secretKey: string,
): string {
  const decodedKey = Buffer.from(secretKey, 'base64');
  const derivedKey = deriveSignatureKey(reference, decodedKey);
  const digest = createHmac('sha256', derivedKey).update(merchantParameters, 'utf8').digest();
  return digest.toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
}
