// The FBR QR shown on the invoice.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/account_move.py:9-23.

import { pyUrlencode } from './py';

/**
 * `_l10n_pk_edi_pos_qr` (models/account_move.py:9-12): the QR of the first POS
 * order of the invoice that has one; the sudo is an access concern and stays
 * with the caller. Null when no order carries a QR.
 */
export function pkInvoiceQr(posOrderQrValues: Iterable<string | null | undefined>): string | null {
  for (const qr of posOrderQrValues) {
    if (qr) return qr;
  }
  return null;
}

/**
 * `_l10n_pk_edi_pos_qr_code_src` (models/account_move.py:14-23): the barcode
 * report URL of the QR, 200x200 with no quiet zone, in urlencode order. The
 * invoice view only calls it when `pkInvoiceQr` found a value.
 */
export function pkQrCodeSrc(qr: string): string {
  const params = pyUrlencode([
    ['barcode_type', 'QR'],
    ['quiet', 0],
    ['value', qr],
    ['width', 200],
    ['height', 200],
  ]);
  return `/report/barcode/?${params}`;
}
