// Pure port of Odoo 20 stock.warehouse group and resupply rule selection.
// Sources: odoo-old/addons/stock/models/stock_warehouse.py.
// The functions return the actions/writes Odoo performs; the caller runs them.

export interface MultiwarehouseGroupInput {
  /**
   * Active warehouses per company, from
   * _read_group([('active', '=', True)], ['company_id'], ['__count']).
   */
  readonly activeWarehouseCounts: readonly number[];
  /** stock.group_stock_multi_warehouses is implied by base.group_user. */
  readonly multiWarehousesImplied: boolean;
  /** stock.group_stock_multi_locations is implied by base.group_user. */
  readonly multiLocationsImplied: boolean;
}

export interface MultiwarehouseGroupActions {
  /** Remove the multi-warehouse group from base.group_user and its users. */
  readonly removeMultiWarehouses: boolean;
  /** Add the multi-warehouse and multi-location groups to base.group_user. */
  readonly addMultiWarehouses: boolean;
  /** Enable stock.group_stock_multi_locations through res.config.settings first. */
  readonly enableMultiLocations: boolean;
}

/**
 * _check_multiwarehouse_group (stock_warehouse.py:308-326): with at most one
 * active warehouse per company the multi-warehouse group is removed from
 * base.group_user; with more than one it is added, enabling multi-locations
 * through the settings wizard first when that group is still missing. Returns
 * null when no active warehouse exists, like Odoo's falsy _read_group result.
 */
export function checkMultiwarehouseGroup(
  input: MultiwarehouseGroupInput,
): MultiwarehouseGroupActions | null {
  if (input.activeWarehouseCounts.length === 0) return null;
  const maxCount = Math.max(...input.activeWarehouseCounts);
  const removeMultiWarehouses = maxCount <= 1 && input.multiWarehousesImplied;
  const addMultiWarehouses = maxCount > 1 && !input.multiWarehousesImplied;
  return {
    removeMultiWarehouses,
    addMultiWarehouses,
    enableMultiLocations: addMultiWarehouses && !input.multiLocationsImplied,
  };
}

export interface StockRuleFields {
  readonly id: bigint;
  readonly routeId: bigint | null;
  /** route_id.supplier_wh_id, resolved through the route. */
  readonly routeSupplierWarehouseId: bigint | null;
  readonly action: string;
  readonly locationSrcId: bigint | null;
  readonly locationSrcUsage: string | null;
  readonly locationDestId: bigint | null;
  readonly locationDestUsage: string | null;
  readonly pickingTypeId: bigint | null;
}

/**
 * _check_reception_resupply (stock_warehouse.py:875-883): the push rules of
 * resupply routes from these warehouses whose source is a transit location get
 * the new reception location as destination. Returns the rule ids to write.
 */
export function selectReceptionResupplyRuleIds(
  rules: readonly StockRuleFields[],
  warehouseIds: readonly bigint[],
): bigint[] {
  return rules
    .filter(
      (rule) =>
        rule.routeSupplierWarehouseId !== null &&
        warehouseIds.includes(rule.routeSupplierWarehouseId) &&
        rule.action === 'push' &&
        rule.locationSrcUsage === 'transit',
    )
    .map((rule) => rule.id);
}

export interface DeliveryResupplyInput {
  readonly warehouseIds: readonly bigint[];
  readonly mtoRouteIds: readonly bigint[];
  readonly lotStockIds: readonly bigint[];
  readonly rules: readonly StockRuleFields[];
  /** stock.warehouse.delivery_steps of the warehouse being updated. */
  readonly deliverySteps: string;
  readonly outTypeId: bigint | null;
  readonly pickTypeId: bigint | null;
}

export interface DeliveryResupplyResult {
  readonly ruleIds: readonly bigint[];
  readonly pickingTypeId: bigint | null;
}

/**
 * _check_delivery_resupply (stock_warehouse.py:885-900): the non-push rules
 * into a transit location, sourced from the warehouse stock location and
 * belonging either to a resupply route from these warehouses or to the MTO
 * route, get the outgoing picking type for ship-only delivery and the pick type
 * otherwise. Returns the ids to write and the picking type.
 */
export function checkDeliveryResupply(input: DeliveryResupplyInput): DeliveryResupplyResult {
  const pickingTypeId = input.deliverySteps === 'ship_only' ? input.outTypeId : input.pickTypeId;
  const ruleIds = input.rules
    .filter(
      (rule) =>
        ((rule.routeSupplierWarehouseId !== null &&
          input.warehouseIds.includes(rule.routeSupplierWarehouseId)) ||
          (rule.routeId !== null && input.mtoRouteIds.includes(rule.routeId))) &&
        rule.action !== 'push' &&
        rule.locationSrcId !== null &&
        input.lotStockIds.includes(rule.locationSrcId) &&
        rule.locationDestUsage === 'transit',
    )
    .map((rule) => rule.id);
  return { ruleIds, pickingTypeId };
}
