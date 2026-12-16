// Pure port of the sale line create-vals shared by the Odoo 20 sale_stock
// extensions stock.move._action_synch_order and stock.move._action_done.
// Source: odoo-old/addons/sale_stock/models/stock.py (pinned 67611077d3ee).
// The create itself is the caller's.

// ---------------------------------------------------------------------------
// _action_synch_order (:93-147) and _action_done (:310-355)
// ---------------------------------------------------------------------------

/** An Odoo (0, 0, vals), (4, id, 0) style command is not modeled: only the move link is. */
export interface SaleLineFromMoveInput {
  readonly moveId: bigint;
  /**
   * The sale order Odoo resolves first: picking.sale_id in _action_synch_order,
   * picking.reference_ids.sale_ids or move.sale_line_id.order_id in
   * _action_done.
   */
  readonly saleOrderId: bigint | null;
  readonly hasSaleLine: boolean;
  readonly picked: boolean;
  /** move.location_dest_id.usage. */
  readonly locationDestUsage: string;
  /** move.location_id.usage. */
  readonly locationUsage: string;
  readonly hasMoveDest: boolean;
  readonly toRefund: boolean;
  readonly productId: bigint;
  /** The name Odoo builds: the sale multiline description or the product display name. */
  readonly name: string;
  /** move.quantity. */
  readonly quantity: number;
  /** move.uom_id. */
  readonly uomId: bigint;
  readonly invoicePolicy: string;
  /** The unit price of an existing line for the product, null when none exists. */
  readonly existingLinePriceUnit: number | null;
  readonly hasExistingLine: boolean;
  /**
   * True for _action_synch_order, which links the move to the existing line and
   * returns; _action_done still creates a line and only reuses its price.
   */
  readonly skipOnExistingLine: boolean;
  /** max(order.order_line.mapped('sequence'), default 0). */
  readonly maxSequence: number;
  /** How many lines this loop already appended. */
  readonly createdCount: number;
}

export interface SaleLineFromMove {
  readonly moveIds: readonly (readonly [4, bigint, 0])[];
  readonly name: string;
  readonly orderId: bigint;
  readonly productId: bigint;
  readonly productUomQty: 0;
  readonly qtyDelivered: number;
  readonly productUomId: bigint;
  readonly priceUnit?: number;
  readonly sequence?: number;
}

/**
 * The create-vals block shared by _action_synch_order (stock.py:93-147) and
 * _action_done (stock.py:310-355): a done, picked move with no sale line yet,
 * delivering to a customer/transit without destination moves (or returning
 * from a customer with a refund) creates one sale line. A return negates the
 * quantity. The price is the existing line's for a delivery policy and zero
 * for an order policy; a new line goes after the order's lines. Null when
 * Odoo skips the move.
 */
export function prepareSaleLineFromMove(input: SaleLineFromMoveInput): SaleLineFromMove | null {
  const delivers =
    (input.locationDestUsage === 'customer' || input.locationDestUsage === 'transit') &&
    !input.hasMoveDest;
  const returns = input.locationUsage === 'customer' && input.toRefund;
  if (
    input.saleOrderId === null ||
    input.hasSaleLine ||
    (input.skipOnExistingLine && input.hasExistingLine) ||
    !input.picked ||
    (!delivers && !returns)
  ) {
    return null;
  }
  const isReturn = input.locationUsage === 'customer' || input.locationUsage === 'transit';
  const result: SaleLineFromMove = {
    moveIds: [[4, input.moveId, 0]],
    name: input.name,
    orderId: input.saleOrderId,
    productId: input.productId,
    productUomQty: 0,
    qtyDelivered: isReturn ? -input.quantity : input.quantity,
    productUomId: input.uomId,
  };
  const priceUnit =
    input.invoicePolicy === 'delivery'
      ? input.existingLinePriceUnit
      : input.invoicePolicy === 'order'
        ? 0
        : null;
  const withPrice = priceUnit === null ? result : { ...result, priceUnit };
  return input.hasExistingLine
    ? withPrice
    : { ...withPrice, sequence: input.maxSequence + input.createdCount + 1 };
}
