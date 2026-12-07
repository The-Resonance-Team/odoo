// _get_invoiced (odoo-old/addons/purchase/models/purchase_order.py:50-68) and
// _compute_bill_matched_ratio (:229-238).
//
// The line qty_to_invoice values come from purchase.order.line._compute_qty_invoiced
// (purchase_order_line.py:211-225), which follows the invoiced and received
// quantities; this function takes them as plain values, like Odoo's _read_group
// result. The 'Product Unit' decimal precision is an input: Odoo reads it from
// decimal.precision.

import { floatIsZero } from '@odoo/addon-uom';

export type PurchaseInvoiceStatus = 'no' | 'to invoice' | 'invoiced';

export interface PurchaseOrderInvoiceLine {
  readonly qtyToInvoice: number;
  readonly displayType?: string | false | null;
}

export interface PurchaseOrderInvoiceStatusInput {
  /** order.state; only 'purchase' is confirmed. */
  readonly state: string | false | null;
  /** order.invoice_ids is non-empty. */
  readonly hasInvoices?: boolean;
  /** decimal.precision('Product Unit'). */
  readonly precisionDigits: number;
  readonly lines: readonly PurchaseOrderInvoiceLine[];
}

/** _get_invoiced: the order billing status from its state and its lines' quantities to invoice. */
export function computePurchaseOrderInvoiceStatus(
  input: PurchaseOrderInvoiceStatusInput,
): PurchaseInvoiceStatus {
  if (input.state !== 'purchase') return 'no';

  const lines = input.lines.filter((line) => !line.displayType);
  const isZero = (line: PurchaseOrderInvoiceLine) =>
    floatIsZero(line.qtyToInvoice, { precisionDigits: input.precisionDigits });

  if (lines.some((line) => !isZero(line))) return 'to invoice';
  if (lines.every(isZero) && input.hasInvoices) return 'invoiced';
  return 'no';
}

export interface PurchaseBillMatchedLine {
  readonly displayType?: string | false | null;
  readonly productQty: number;
  readonly qtyInvoiced: number;
  readonly qtyReceived: number;
  /** product_id.purchase_method: 'purchase' (ordered) or 'receive' (delivered). */
  readonly purchaseMethod?: string | null;
}

/**
 * _compute_bill_matched_ratio: the mean billed ratio of the product lines,
 * as a percentage. A line's base quantity is the ordered quantity for an
 * ordered-policy product and the received quantity otherwise; a zero base
 * counts as a zero ratio.
 */
export function computePurchaseOrderBillMatchedRatio(
  lines: readonly PurchaseBillMatchedLine[],
): number {
  const productLines = lines.filter((line) => !line.displayType);
  if (productLines.length === 0) return 0;

  const ratios = productLines.map((line) => {
    const baseQuantity = line.purchaseMethod === 'purchase' ? line.productQty : line.qtyReceived;
    return baseQuantity ? line.qtyInvoiced / baseQuantity : 0;
  });
  return (ratios.reduce((sum, ratio) => sum + ratio, 0) / productLines.length) * 100;
}
