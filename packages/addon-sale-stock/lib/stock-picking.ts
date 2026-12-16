// Pure ports of the Odoo 20 sale_stock extensions of stock.picking, stock.rule
// and stock.move.line. Source: odoo-old/addons/sale_stock/models/stock.py
// (pinned 67611077d3ee). Recordsets, writes and the return picking creation
// stay in the caller.

// ---------------------------------------------------------------------------
// StockPicking._compute_sale_id (:276-282)
// ---------------------------------------------------------------------------

/**
 * _compute_sale_id (stock.py:276-282): the picking's sale is the first order
 * of its moves' sale lines; null when there is none. The order of the
 * supplied ids is the recordset order.
 */
export function computeSaleId(saleOrderIds: readonly bigint[]): bigint | null {
  return saleOrderIds.length === 0 ? null : saleOrderIds[0];
}

// ---------------------------------------------------------------------------
// StockPicking._compute_move_type (:284-292)
// ---------------------------------------------------------------------------

export type PickingMoveType = 'direct' | 'one';

/**
 * _compute_move_type (stock.py:284-292): with sale orders, any direct shipping
 * policy makes the picking direct, otherwise it delivers all at once. Null
 * when no sale order is linked and Odoo keeps the super() value.
 */
export function computePickingMoveType(
  saleOrderPickingPolicies: readonly string[],
): PickingMoveType | null {
  if (saleOrderPickingPolicies.length === 0) return null;
  return saleOrderPickingPolicies.some((policy) => policy === 'direct') ? 'direct' : 'one';
}

// ---------------------------------------------------------------------------
// StockRule._get_custom_move_fields (:261-265)
// ---------------------------------------------------------------------------

/** _get_custom_move_fields: the sale fields copied from the rule to the move. */
export function computeCustomMoveFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'sale_line_id', 'partner_id', 'sequence', 'to_refund'];
}

// ---------------------------------------------------------------------------
// StockMoveLine._should_show_lot_in_invoice (:254-256)
// ---------------------------------------------------------------------------

export interface ShowLotInInvoiceInput {
  readonly locationUsage: string;
  readonly locationDestUsage: string;
  /** The intercompany stock location is one of the two move line locations. */
  readonly hasIntercompanyLocation: boolean;
}

/**
 * _should_show_lot_in_invoice (stock.py:254-256): a lot is printed when the
 * move line touches a customer location or the intercompany location.
 */
export function shouldShowLotInInvoice(input: ShowLotInInvoiceInput): boolean {
  return (
    input.locationUsage === 'customer' ||
    input.locationDestUsage === 'customer' ||
    input.hasIntercompanyLocation
  );
}

// ---------------------------------------------------------------------------
// StockPicking._create_return (:357-367)
// ---------------------------------------------------------------------------

/**
 * _create_return (stock.py:357-367): a return reason id from the context is
 * kept only when it is a digit string naming an existing return.reason.
 * Returns the id to write, or null.
 */
export function parseReturnReasonId(
  contextValue: string | null,
  existingReturnReasonIds: readonly bigint[],
): bigint | null {
  if (contextValue === null || !/^[0-9]+$/.test(contextValue)) return null;
  const id = BigInt(contextValue);
  return existingReturnReasonIds.includes(id) ? id : null;
}

// ---------------------------------------------------------------------------
// StockPicking._prepare_return_move_default_values (:407-411) and
// _prepare_return_picking_default_values (:413-418)
// ---------------------------------------------------------------------------

export interface ReturnMoveDefaultValues {
  readonly saleLineId?: bigint;
}

/**
 * _prepare_return_move_default_values (stock.py:407-411): a returned move of
 * a sale line carries that line to the return move.
 */
export function prepareReturnMoveDefaultValues(saleLineId: bigint | null): ReturnMoveDefaultValues {
  return saleLineId === null ? {} : { saleLineId };
}

export interface ReturnPickingDefaultValues {
  readonly saleId?: bigint;
}

/**
 * _prepare_return_picking_default_values (stock.py:413-418): the return
 * picking keeps the sale order of the picking it returns.
 */
export function prepareReturnPickingDefaultValues(
  saleId: bigint | null,
): ReturnPickingDefaultValues {
  return saleId === null ? {} : { saleId };
}
