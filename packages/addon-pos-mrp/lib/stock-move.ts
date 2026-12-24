// Pure port of Odoo 20 pos_mrp's stock.move._get_lot_line_qty.
// Source: odoo-old/addons/pos_mrp/models/stock_picking.py:7-11, with the
// pos_stock super at odoo-old/addons/pos_stock/models/stock_move.py:158-159.

export interface PosLotLineQtyInput {
  /** line.product_id.tracking. */
  readonly tracking: string;
  /** line.qty. */
  readonly lineQty: number;
  /** move.bom_line_id is set. */
  readonly hasBomLine: boolean;
  /** move.product_qty, the move demand in the product UoM. */
  readonly moveProductQty: number;
}

/**
 * _get_lot_line_qty (stock_picking.py:7-11): a move created for a kit BoM line
 * moves its own demand, not the ordered line quantity. Other moves keep the
 * pos_stock base: one unit for a serial number, else the absolute line qty.
 * lines_data is unused by both implementations.
 */
export function computeLotLineQty(input: PosLotLineQtyInput): number {
  if (input.hasBomLine) return input.moveProductQty;
  return input.tracking === 'serial' ? 1 : Math.abs(input.lineQty);
}
