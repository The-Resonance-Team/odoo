// Pure port of Odoo 20 mrp_subcontracting stock.quant search.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_quant.py (pinned
// 67611077d3ee).

import type { OdooDomain } from './domain';

/**
 * _search_is_subcontract (stock_quant.py:12-17): only 'in' is implemented and
 * the domain filters the quants of the companies' subcontracting locations.
 * Returns null for Odoo's NotImplemented.
 */
export function searchIsSubcontractQuantDomain(
  operator: string,
  subcontractingLocationIds: readonly bigint[],
): OdooDomain | null {
  if (operator !== 'in') return null;
  return [['location_id', operator, subcontractingLocationIds]];
}
