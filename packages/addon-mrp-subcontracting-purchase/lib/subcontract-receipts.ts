// Shared selector for the last done subcontract receipt used by
// mrp_production._post_subcontract_extra_cost and
// stock_move._get_value_from_account_move in mrp_subcontracting_purchase.
// Source: odoo-old/addons/mrp_subcontracting_purchase/models/mrp_production.py:41-43,
//         odoo-old/addons/mrp_subcontracting_purchase/models/stock_move.py:16-18.

export interface SubcontractReceipt {
  readonly id: bigint;
  /** stock.move.state; only 'done' qualifies. */
  readonly state: string;
  /** stock.move.is_subcontract. */
  readonly isSubcontract: boolean;
  /** stock.move.purchase_line_id is set. */
  readonly hasPurchaseLine: boolean;
  /** stock.move.create_date. */
  readonly createDate: Date;
}

/**
 * The most recently created done subcontract receipt with a purchase line.
 * Odoo's `.sorted('create_date', reverse=True)[:1]` is stable on the
 * recordset order (ascending id), so equal creation dates keep the lowest id.
 */
export function selectLastSubcontractDoneReceipt<T extends SubcontractReceipt>(
  moveDestIds: readonly T[],
): T | null {
  const candidates = moveDestIds.filter(
    (move) => move.state === 'done' && move.isSubcontract && move.hasPurchaseLine,
  );
  if (candidates.length === 0) return null;
  return [...candidates].sort(
    (a, b) =>
      b.createDate.getTime() - a.createDate.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )[0];
}
