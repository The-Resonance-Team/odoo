// PKCS#7 signed content extraction for FatturaPA p7m files.
//
// Source: odoo-old/addons/l10n_it_edi/tools/remove_signature.py
//   remove_signature            :23-30
//   remove_signature_fallback   :84-114
//
// The OpenSSL strategy is a caller-provided function (Odoo binds pyOpenSSL);
// the ASN1 fallback is pure. The ASN1 reader lives in ./asn1.

import { Asn1Reader } from './asn1';

export const PKCS7_DATA_OID = '1.2.840.113549.1.7.1';

/** remove_signature_fallback (:84-114): the PKCS#7 data octet strings. */
export function removeSignatureFallback(content: Uint8Array): Uint8Array {
  let result: Uint8Array | null = null;
  let headerFound = false;
  let dataFound = false;
  for (const node of new Asn1Reader().buildFromStream(content)) {
    if (node.kind === 'ObjectIdentifier' && node.content === PKCS7_DATA_OID) headerFound = true;
    if (headerFound && node.kind === 'OctetString') {
      dataFound = true;
      const part = node.content as Uint8Array;
      const merged: Uint8Array = new Uint8Array((result?.length ?? 0) + part.length);
      merged.set(result ?? new Uint8Array(), 0);
      merged.set(part, result?.length ?? 0);
      result = merged;
    } else if (dataFound) {
      break;
    }
  }
  if (!headerFound) throw new Error('ASN1 Header not found');
  if (!dataFound) throw new Error('ASN1 Content not found');
  return result!;
}

/**
 * remove_signature (:23-30): the first strategy that succeeds wins, the
 * OpenSSL one first when the caller provides it. Odoo suppresses every
 * exception of a strategy and moves on.
 */
export function removeSignature(
  content: Uint8Array,
  opensslRemover?: (content: Uint8Array) => Uint8Array,
): Uint8Array | undefined {
  const strategies = [opensslRemover, removeSignatureFallback].filter(
    (strategy): strategy is (content: Uint8Array) => Uint8Array => Boolean(strategy),
  );
  for (const strategy of strategies) {
    try {
      return strategy(content);
    } catch {
      // Suppressed, exactly like contextlib.suppress(Exception).
    }
  }
  return undefined;
}
