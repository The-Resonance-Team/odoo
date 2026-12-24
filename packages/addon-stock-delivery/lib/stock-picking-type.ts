// Pure ports of the stock_delivery stock.picking.type extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_picking_type.py (pinned
// 67611077d3ee), lines cited per function.
// The fields, their compute and the ir.config_parameter UoM labels stay with
// the caller.

/**
 * `_get_batch_group_by_keys` (:33-35): the carrier grouping flag is one more
 * batch group-by key after the super keys.
 */
export function appendBatchGroupByCarrierKey(keys: readonly string[]): string[] {
  return [...keys, 'batch_group_by_carrier'];
}
