// Pure ports of the Odoo 20 pos_sale_stock extension of sale.order.
// Source: odoo-old/addons/pos_sale_stock/models/sale_order.py (pinned
// 67611077d3ee). Loading the data into the PoS and the ORM reads stay in the
// caller.

// ---------------------------------------------------------------------------
// sale.order._load_pos_data_fields (sale_order.py:9-11)
// ---------------------------------------------------------------------------

/**
 * _load_pos_data_fields (sale_order.py:9-11): the PoS also loads the sale
 * order's picking ids, appended after the fields the dependency addons load.
 */
export function computeSaleOrderPosDataFields(fields: readonly string[]): string[] {
  return [...fields, 'picking_ids'];
}
