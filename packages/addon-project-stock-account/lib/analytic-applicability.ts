// Pure port of Odoo 20 project_stock_account account.analytic.applicability
// extension.
// Source: odoo-old/addons/project_stock_account/models/analytic_applicability.py
// (pinned 67611077d3ee)
//   business_domain selection_add with ondelete :9-14
// The field storage and the ORM ondelete registration stay in the caller.

import type { SelectionEntry } from './analytic-line';

/** The business domain of a stock picking (stock_move.py:35). */
export const STOCK_PICKING_BUSINESS_DOMAIN = 'stock_picking';

/** `selection_add=[('stock_picking', 'Stock Picking')]` (:11). */
export const ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS: readonly SelectionEntry[] = [
  { value: STOCK_PICKING_BUSINESS_DOMAIN, label: 'Stock Picking' },
];

/**
 * The `ondelete` policy of an added `business_domain` value (:12): Odoo
 * defaults every selection_add value to 'set null', but `business_domain` is
 * required, which the ORM refuses to combine with 'set null'
 * (odoo/orm/fields_selection.py:137-145). project_stock_account therefore
 * cascades the stock_picking records. Every other value keeps the default.
 */
export function getAnalyticApplicabilityOnDelete(businessDomain: string): 'cascade' | 'set null' {
  return businessDomain === STOCK_PICKING_BUSINESS_DOMAIN ? 'cascade' : 'set null';
}

/**
 * The extended `business_domain` selection (:9-14): Odoo appends the added
 * values to the base selection, keeping the order of the base entries.
 */
export function extendAnalyticApplicabilityBusinessDomainSelection(
  baseSelection: readonly SelectionEntry[],
): SelectionEntry[] {
  return [...baseSelection, ...ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS];
}
