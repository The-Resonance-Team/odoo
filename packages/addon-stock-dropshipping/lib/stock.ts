// Pure ports of the stock_dropshipping stock extensions.
// Source: odoo-old/addons/stock_dropshipping/models/stock.py and
// models/stock_replenish_mixin.py (pinned 67611077d3ee).

import { andDomain, excludeIdDomain, orDomain, type Domain } from './domain';

/**
 * `StockRule._get_procurements_to_merge_groupby` (stock.py:11-15): the sale
 * line id is prepended to purchase_stock's merge key so procurements of
 * different sale lines never merge. The base key is purchase_stock's
 * (addons/purchase_stock/models/stock_rule.py:210-218).
 */
export function prependSaleLineMergeGroup(
  saleLineId: bigint | null,
  superGroupby: readonly unknown[],
): readonly unknown[] {
  return [saleLineId, ...superGroupby];
}

/**
 * `StockRule._compute_picking_type_code_domain` (stock.py:17-22): a buy rule
 * also accepts the dropship picking type code. stock's base domain is empty
 * (addons/stock/models/stock_rule.py:202-203).
 */
export function computePickingTypeCodeDomain(
  action: string | null,
  baseDomain: readonly string[],
): string[] {
  return action === 'buy' ? [...baseDomain, 'dropship'] : [...baseDomain];
}

export interface SaleRuleDomainInput {
  /** Whether values carries a sale_line_id. */
  readonly hasSaleLineId: boolean;
  /** values['company_id'] id; null when absent. */
  readonly companyId: bigint | null;
}

/**
 * `StockRule._get_rule_domain` (stock.py:24-30): a rule search with a sale line
 * id and a company is restricted to that company even for a regular user.
 * stock restricts by company only for the superuser
 * (addons/stock/models/stock_rule.py:634-651).
 */
export function addSaleCompanyToRuleDomain(base: Domain, input: SaleRuleDomainInput): Domain {
  if (!input.hasSaleLineId || input.companyId === null) {
    return base;
  }
  return andDomain(base, [['company_id', '=', input.companyId]]);
}

/**
 * `StockPickingType._compute_warehouse_id` (stock.py:67-72): after stock's
 * company warehouse fallback (addons/stock/models/stock_picking_type.py:503-510),
 * a dropship type has no warehouse.
 */
export function computeWarehouseId(
  code: string,
  currentWarehouseId: bigint | null,
  companyWarehouseId: bigint | null,
): bigint | null {
  if (code === 'dropship') {
    return null;
  }
  return currentWarehouseId ?? companyWarehouseId;
}

/**
 * `StockPickingType._compute_default_location_src_id` (stock.py:54-58): a
 * dropship type takes the supplier location. The base (stock_picking_type.py:464-473)
 * takes it for incoming types and the warehouse stock location otherwise.
 */
export function computeDefaultLocationSrcId(
  code: string,
  warehouseStockLocationId: bigint,
  supplierLocationId: bigint,
): bigint {
  return code === 'dropship' || code === 'incoming' ? supplierLocationId : warehouseStockLocationId;
}

/**
 * `StockPickingType._compute_default_location_dest_id` (stock.py:60-65): a
 * dropship type takes the customer location. The base
 * (stock_picking_type.py:475-484) takes it for outgoing types and the
 * warehouse stock location otherwise.
 */
export function computeDefaultLocationDestId(
  code: string,
  warehouseStockLocationId: bigint,
  customerLocationId: bigint,
): bigint {
  return code === 'dropship' || code === 'outgoing' ? customerLocationId : warehouseStockLocationId;
}

/**
 * `StockPickingType._compute_show_picking_type` (stock.py:74-78): a dropship
 * type is shown, like stock's incoming, outgoing and internal types
 * (stock_picking_type.py:512-515).
 */
export function computeShowPickingType(code: string): boolean {
  return ['incoming', 'outgoing', 'internal', 'dropship'].includes(code);
}

/**
 * `StockPickingType._compute_show_return_picking_type` (stock.py:80-84): a
 * dropship type allows returns, like the base three codes
 * (stock_picking_type.py:517-520).
 */
export function computeShowReturnPickingType(code: string): boolean {
  return ['incoming', 'outgoing', 'internal', 'dropship'].includes(code);
}

/** The added `stock.picking.type.code` selection value (stock.py:51-53). */
export const DROPSHIP_PICKING_TYPE_CODE = 'dropship';

/**
 * The selection's `ondelete` (stock.py:51-53): a dropship picking type being
 * deleted becomes an archived outgoing type.
 */
export function dropshipCodeOndelete(): { readonly code: 'outgoing'; readonly active: false } {
  return { code: 'outgoing', active: false };
}

/**
 * `StockLot._get_outgoing_domain` (stock.py:88-92): the base domain OR a
 * subdomain of a customer destination and a supplier source, so dropshipped
 * lots are outgoing.
 */
export function computeOutgoingLotDomain(base: Domain): Domain {
  return orDomain(base, [
    ['location_dest_id.usage', '=', 'customer'],
    ['location_id.usage', '=', 'supplier'],
  ]);
}

/**
 * `StockReplenishMixin._get_allowed_route_domain`
 * (stock_replenish_mixin.py:10-13): the dropship route is excluded from the
 * routes the replenish wizard offers.
 */
export function excludeDropshipRouteDomain(base: Domain, dropshipRouteId: bigint): Domain {
  return andDomain(base, excludeIdDomain(dropshipRouteId));
}
