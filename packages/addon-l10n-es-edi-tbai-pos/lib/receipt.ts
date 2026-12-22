// TicketBAI QR on the POS receipt data.
// Source: odoo-old/addons/l10n_es_edi_tbai_pos/receipt/pos_order_receipt.py:9-15.

/** The receipt data shape the addon touches: an image payload and the rest. */
export interface PosReceiptImageData {
  readonly image: Readonly<Record<string, unknown>>;
}

/**
 * `pos.order.receipt.order_receipt_generate_data` (pos_order_receipt.py:9-15):
 * for a Spanish company the receipt's image payload gets the TicketBAI QR
 * under `l10n_es_pos_tbai_qrsrc`. `_order_receipt_generate_qr_code` renders
 * the QR image from the URL; that rendering is out of scope, so the caller
 * passes the generated source.
 *
 * Odoo mutates `data['image']` in place; this returns a copy and leaves the
 * input untouched. The non-Spanish case is returned unchanged.
 */
export function receiptDataWithTbaiQr<T extends PosReceiptImageData>(input: {
  readonly data: T;
  readonly countryCode: string | null;
  readonly qrSrc: string;
}): T {
  if (input.countryCode !== 'ES') return input.data;
  return { ...input.data, image: { ...input.data.image, l10n_es_pos_tbai_qrsrc: input.qrSrc } };
}
