// Pure port of the pos_sale receipt extension
// (odoo-old/addons/pos_sale/receipt/pos_order_receipt.py:5-16, pinned
// 67611077d3ee). Rendering stays in the caller.

/** One generated receipt line data dictionary. */
export interface ReceiptLineData {
  readonly [key: string]: unknown;
}

/**
 * `_order_receipt_generate_line_data` (:9-16): each line data gets the
 * `sale_order_name` of the POS line's origin sale order (the JS copy is
 * generate_printer_data.js:8-16), or null for Odoo's
 * False. `saleOrderNames` is parallel to `lineData`, like `self.lines`.
 */
export function generateReceiptLineData(
  lineData: readonly ReceiptLineData[],
  saleOrderNames: readonly (string | null)[],
): ReceiptLineData[] {
  return lineData.map((data, index) => ({
    ...data,
    sale_order_name: saleOrderNames[index] ?? null,
  }));
}
