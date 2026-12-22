// Pure ZATCA QR-code payload encoding.
// Source: odoo-old/addons/l10n_sa_edi/models/l10n_sa_edi_document.py
//   _l10n_sa_get_qr_code_encoding          :480-487
//   _l10n_sa_build_simplified_phase_2_qr   :489-530
//   _l10n_sa_get_phase_2_qr                :539-547
// The invoice hash, signature and certificate values are computed elsewhere
// (XML canonicalization and cryptography) and are plain inputs here.

import { floatRepr } from '@odoo/addon-account-edi-ubl-cii';

function bigEndian(value: number, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let index = length - 1; index >= 0; index -= 1) {
    bytes[index] = value & 0xff;
    value = Math.floor(value / 256);
  }
  return bytes;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((length, part) => length + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/**
 * _l10n_sa_get_qr_code_encoding (l10n_sa_edi_document.py:480-487): one TLV
 * field, tag on one byte, byte length on `intLength` big-endian bytes, then
 * the UTF-8 value.
 */
export function encodeQrField(tag: number, field: string | Uint8Array, intLength = 1): Uint8Array {
  const value = typeof field === 'string' ? new TextEncoder().encode(field) : field;
  return concat([bigEndian(tag, 1), bigEndian(value.length, intLength), value]);
}

export interface SimplifiedPhase2QrInput {
  /** IssueDate + IssueTime read from the XML, as a naive Riyadh timestamp. */
  readonly invoiceDateTime: string | null;
  readonly sellerName?: string | null;
  readonly vat?: string | null;
  readonly amountTotal?: number | null;
  readonly amountTax?: number | null;
  /** Base64 invoice hash, kept as the ASCII bytes Odoo encodes (tag 6). */
  readonly invoiceHash?: string | Uint8Array | null;
  readonly signature?: string | null;
  /** Raw public-key bytes (tag 8). */
  readonly publicKey?: Uint8Array | null;
  /** Raw certificate-signature bytes (tag 9). */
  readonly certificateSignature?: Uint8Array | null;
}

/**
 * _l10n_sa_build_simplified_phase_2_qr (l10n_sa_edi_document.py:489-530):
 * tags 1 to 9 in order, base64 encoded. Without a timestamp, VAT, certificate
 * or signature Odoo encodes nothing and returns the empty string. Odoo reads
 * the certificate record for tags 8 and 9; the rewrite takes the raw bytes.
 * The timestamp is the XML one, `YYYY-MM-DDTHH:MM:SS`, not a new conversion.
 */
export function buildSimplifiedPhase2Qr(input: SimplifiedPhase2QrInput): string {
  if (
    !input.invoiceDateTime ||
    !input.vat ||
    !input.publicKey ||
    !input.certificateSignature ||
    !input.signature
  ) {
    return '';
  }
  const fields = concat([
    encodeQrField(1, input.sellerName ?? ''),
    encodeQrField(2, input.vat),
    encodeQrField(3, input.invoiceDateTime),
    encodeQrField(4, floatRepr(Math.abs(input.amountTotal ?? 0), 2)),
    encodeQrField(5, floatRepr(Math.abs(input.amountTax ?? 0), 2)),
    encodeQrField(6, input.invoiceHash ?? new Uint8Array()),
    encodeQrField(7, input.signature),
    encodeQrField(8, input.publicKey ?? new Uint8Array()),
    encodeQrField(9, input.certificateSignature),
  ]);
  return Buffer.from(fields).toString('base64');
}

/** _l10n_sa_build_standard_phase_2_qr (l10n_sa_edi_document.py:532-537): only an accepted document with an attachment has a QR code. */
export function standardPhase2Qr(input: {
  readonly state: string;
  readonly documentXml: string | null;
  readonly qrText: string | null;
}): string {
  const accepted = input.state === 'accepted' || input.state === 'warning';
  if (accepted && input.documentXml) {
    return input.qrText ?? '';
  }
  return '';
}
