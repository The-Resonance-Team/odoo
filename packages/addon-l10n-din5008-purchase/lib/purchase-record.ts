// The model guard shared by the three DIN 5008 purchase templates.
//
// Source: odoo-old/addons/l10n_din5008_purchase/report/
// din5008_purchase_order_templates.xml:4,40,52 (Odoo 20). The record stays in
// the caller; this module only names the model and the pure guard.

/** The model every template of the addon tests (`purchase.order`). */
export const PURCHASE_ORDER_MODEL = 'purchase.order';

/** A report record reduced to the model check: `o` with `o._name`. */
export interface PurchaseRecord {
  /** `o._name`. */
  readonly model: string;
}

/**
 * `o and o._name == 'purchase.order'`
 * (din5008_purchase_order_templates.xml:4,40,52): false for no record and for
 * another model.
 */
export function isPurchaseOrder<T extends PurchaseRecord>(
  record: T | null | undefined,
): record is T {
  return record != null && record.model === PURCHASE_ORDER_MODEL;
}
