// Pure port of the Spain POS receipt extension.
//
// Source: odoo-old/addons/l10n_es_pos/receipt/pos_order_receipt.py and
// static/src/app/utils/printer/generate_printer_data.js (Odoo 20 @
// 67611077d3ee). QWeb rendering, the printer transport and the account move
// record stay in the caller: this function augments the receipt's extra data.

/**
 * `order_receipt_generate_data` (receipt/pos_order_receipt.py:9-13) and
 * `GeneratePrinterData.generateReceiptData`
 * (static/src/app/utils/printer/generate_printer_data.js:8-16): a simplified
 * invoice receipt carries the invoice name in `extra_data.invoice_name`; the
 * Python receipt reads it from the account move and the JS printer from
 * `order.invoice_name`, set during payment validation.
 *
 * Returns a shallow copy and never mutates the input. Odoo assigns
 * `account_move.name`, which is `False` for an empty move, so a null name is
 * written as the key's value rather than omitted.
 */
export function receiptExtraData(
  extraData: Readonly<Record<string, unknown>>,
  isSimplified: boolean,
  invoiceName: string | null,
): Record<string, unknown> {
  if (!isSimplified) {
    return { ...extraData };
  }
  return { ...extraData, invoice_name: invoiceName };
}
