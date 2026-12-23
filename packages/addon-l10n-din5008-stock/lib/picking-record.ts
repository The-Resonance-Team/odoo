// The model guard shared by the DIN 5008 stock templates.
//
// Source: odoo-old/addons/l10n_din5008_stock/report/din5008_stock_templates.xml:6,12
// and report/din5008_stock_picking_layout.xml:6 (Odoo 20). The record stays in
// the caller; this module only names the model and the pure guard.

/** The model every template of the addon tests (`stock.picking`). */
export const STOCK_PICKING_MODEL = 'stock.picking';

/** A report record reduced to the model check: `o` with `o._name`. */
export interface StockPickingRecord {
  /** `o._name`. */
  readonly model: string;
}

/**
 * `o and o._name == 'stock.picking'` (din5008_stock_templates.xml:6,12;
 * din5008_stock_picking_layout.xml:6): false for no record and for another
 * model.
 */
export function isStockPicking<T extends StockPickingRecord>(
  record: T | null | undefined,
): record is T {
  return record != null && record.model === STOCK_PICKING_MODEL;
}
