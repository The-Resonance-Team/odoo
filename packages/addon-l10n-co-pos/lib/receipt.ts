// Pure port of the Colombia POS receipt extension.
//
// Source: odoo-old/addons/l10n_co_pos/receipt/pos_order_receipt.py,
// receipt/pos_order_receipt.xml and
// static/src/app/utils/printer/generate_printer_data.js (Odoo 20 @
// 67611077d3ee). QWeb rendering, the printer transport and the order and
// company records stay in the caller: these functions decide the receipt data
// and the template conditions.

import { isColombianCountry } from './country';

/** The receipt data conditions map (`data['conditions']`). */
export type ReceiptConditions = Readonly<Record<string, unknown>>;

/**
 * `order_receipt_generate_data` (receipt/pos_order_receipt.py:9-12) and
 * `GeneratePrinterData.generateReceiptData`
 * (static/src/app/utils/printer/generate_printer_data.js:8-12): the receipt
 * conditions carry `code_co`, whether the company country is Colombia. Both
 * Odoo copies assign the key unconditionally, so a non-Colombian company gets
 * false rather than a missing key, and a previous value is overwritten.
 * Returns a shallow copy and never mutates the input conditions.
 */
export function receiptConditions(
  conditions: ReceiptConditions,
  countryCode: string | null | undefined,
): Record<string, unknown> {
  return { ...conditions, code_co: isColombianCountry(countryCode) };
}

/**
 * receipt/pos_order_receipt.xml:6-8 (inheriting the `before-footer` div of
 * point_of_sale/receipt/pos_order_receipt.xml:126): the order name is printed
 * before the footer only when the order has a name and `code_co` is truthy.
 * The template reads `conditions.get('code_co')`, so a missing key is falsy,
 * and renders the name with `t-out`; the QWeb rendering is the caller's.
 */
export function showReceiptOrderName(
  orderName: string | null | undefined,
  conditions: ReceiptConditions,
): boolean {
  return Boolean(orderName && conditions.code_co);
}
