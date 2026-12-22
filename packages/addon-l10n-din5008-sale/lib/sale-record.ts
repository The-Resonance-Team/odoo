// The model guard and quotation states shared by the DIN 5008 sale templates.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:6,
// 8, 53, 94, 96 and report/din5008_sale_order_layout.xml:6 (Odoo 20). The record
// stays in the caller; this module only names the model and the pure guards.

/** The model every template of the addon tests (`sale.order`). */
export const SALE_ORDER_MODEL = 'sale.order';

/** A report record reduced to the model check: `doc` with `doc._name`. */
export interface SaleRecord {
  /** `doc._name`. */
  readonly model: string;
}

/**
 * `doc and doc._name == 'sale.order'` (din5008_sale_templates.xml:6,53,94;
 * din5008_sale_order_layout.xml:6): false for no record and for another model.
 */
export function isSaleOrder<T extends SaleRecord>(record: T | null | undefined): record is T {
  return record != null && record.model === SALE_ORDER_MODEL;
}

/**
 * The states Odoo treats as a quotation: `doc.state in {'draft', 'sent'}`
 * (din5008_sale_templates.xml:8,96). The sale.order state selection also has
 * `sale` and `cancel`, which fall to the order branch.
 */
export const SALE_QUOTATION_STATES = ['draft', 'sent'] as const;

/** `state in {'draft', 'sent'}` (din5008_sale_templates.xml:8,96). */
export function isQuotationState(state: string | null | undefined): boolean {
  return state != null && (SALE_QUOTATION_STATES as readonly string[]).includes(state);
}
