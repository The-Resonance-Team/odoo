// The FBR QR of the POS receipt.
// Source: odoo-old/addons/l10n_pk_edi_pos/receipt/pos_order_receipt.py:7-15.

/**
 * `order_receipt_generate_data` (receipt/pos_order_receipt.py:7-15): only a
 * Pakistani company puts the order's FBR QR in the receipt's extra data, and
 * only when the order has one. The QR image encoding is rendering and stays
 * with the caller; this returns the value to encode, or null.
 */
export function pkReceiptQrValue(
  countryCode: string | null | undefined,
  orderQr: string | null | undefined,
): string | null {
  if (countryCode !== 'PK') return null;
  return orderQr || null;
}
