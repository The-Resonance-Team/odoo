// sale_purchase_stock view attributes:
//   purchase_order_views.xml:9-12  dest_address_id groups and readonly
//   stock_picking_views.xml:8-10   action_return invisible
//
// Only the boolean expressions are ported: the views, the access group and the
// fields they read are data and stay with the caller.

/**
 * purchase.order form: `dest_address_id` is readonly when the order is
 * locked or already linked to a sale order (`readonly="locked or
 * has_sale_order"`). Its `groups="sales_team.group_sale_salesman"` attribute
 * is an access-group decision, not a pure one.
 */
export function computeDestAddressReadonly(locked: boolean, hasSaleOrder: boolean): boolean {
  return locked || hasSaleOrder;
}

export interface ReturnActionInput {
  /** stock.picking.show_return. */
  readonly showReturn: boolean;
  readonly state: string;
  /** stock.picking.purchase_id, null when unset. */
  readonly purchaseId: bigint | null;
  /** stock.picking.sale_id, null when unset. */
  readonly saleId: bigint | null;
}

/**
 * stock.picking form: `action_return` is invisible with
 * `not show_return or not (state == 'done' or purchase_id or sale_id)`, so it
 * is visible when it may be shown and the picking is done or linked to a
 * purchase or sale order.
 */
export function computeReturnActionVisible(input: ReturnActionInput): boolean {
  return (
    input.showReturn &&
    (input.state === 'done' || input.purchaseId !== null || input.saleId !== null)
  );
}
