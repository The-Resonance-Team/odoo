// _compute_qty_invoiced and _prepare_qty_invoiced
// (odoo-old/addons/purchase/models/purchase_order_line.py:211-225,261-271) and
// _compute_qty_to_invoice_raw (:246-249).
//
// The invoice lines are the caller's: it filters them (_get_invoice_lines,
// :273-284, for the accrual date or excluded bill lines), converts each
// quantity to the purchase line unit with addon-uom (round=False) and resolves
// product_id.purchase_method. The state checks are plain values.

export interface PurchaseInvoiceLine {
  /** inv_line.move_id.state. */
  readonly moveState: string;
  /** inv_line.move_id.payment_state. */
  readonly paymentState?: string | null;
  /** inv_line.move_id.move_type. */
  readonly moveType: string;
  /** inv_line.quantity converted to the purchase line unit, unrounded. */
  readonly quantity: number;
}

export interface PurchaseLineQtyInvoicedInput {
  /** line.order_id.state. */
  readonly orderState: string | false | null;
  /** line.product_qty. */
  readonly productQty: number;
  /** line.qty_received. */
  readonly qtyReceived: number;
  /** line.product_id.purchase_method: 'purchase' (ordered) or 'receive' (delivered). */
  readonly purchaseMethod?: string | null;
  /** line._get_invoice_lines(). */
  readonly invoiceLines: readonly PurchaseInvoiceLine[];
}

export interface PurchaseLineQtyInvoicedResult {
  readonly qtyInvoiced: number;
  readonly qtyToInvoice: number;
}

/**
 * _compute_qty_invoiced: the billed quantity is the sum of the in_invoice
 * quantities minus the in_refund ones, skipping cancelled moves unless they
 * are legacy invoicing. The quantity to invoice follows the product's
 * purchase method, and is zero outside the 'purchase' state.
 */
export function computePurchaseLineQtyInvoiced(
  input: PurchaseLineQtyInvoicedInput,
): PurchaseLineQtyInvoicedResult {
  let qtyInvoiced = 0;
  for (const invoiceLine of input.invoiceLines) {
    if (invoiceLine.moveState !== 'cancel' || invoiceLine.paymentState === 'invoicing_legacy') {
      if (invoiceLine.moveType === 'in_invoice') qtyInvoiced += invoiceLine.quantity;
      else if (invoiceLine.moveType === 'in_refund') qtyInvoiced -= invoiceLine.quantity;
    }
  }

  let qtyToInvoice = 0;
  if (input.orderState === 'purchase') {
    qtyToInvoice =
      input.purchaseMethod === 'purchase'
        ? input.productQty - qtyInvoiced
        : input.qtyReceived - qtyInvoiced;
  }
  return { qtyInvoiced, qtyToInvoice };
}

/** _compute_qty_to_invoice_raw: the ordered quantity not billed. */
export function computePurchaseLineQtyToInvoiceRaw(
  productQty: number,
  qtyInvoiced: number,
): number {
  return productQty - qtyInvoiced;
}
