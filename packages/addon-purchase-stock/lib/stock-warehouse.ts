// Pure ports of Odoo 20 purchase_stock stock.warehouse buy-route behavior.
// Source: odoo-old/addons/purchase_stock/models/stock.py
//   _compute_buy_to_resupply            :83-86
//   _inverse_buy_to_resupply            :88-98
//   _create_or_update_route            :100-105
//   _generate_global_route_rules_values :107-129
//   _get_all_routes                    :130-133
//   _update_name_and_code              :146-153
//
// The functions take plain values: no recordset, ORM cache, database or
// translation. Commands are returned as the resulting id lists.

export interface BuyToResupplyInput {
  readonly warehouseId: bigint;
  /** buy_pull_id.route_id.warehouse_ids. */
  readonly routeWarehouseIds: readonly bigint[];
  /** buy_pull_id.route_id.warehouse_selectable. */
  readonly routeWarehouseSelectable: boolean;
}

/**
 * _compute_buy_to_resupply (stock.py:83-86): a warehouse buys to resupply when
 * it is on the buy route, or when the route is selectable and none is.
 */
export function computeBuyToResupply(input: BuyToResupplyInput): boolean {
  return (
    input.routeWarehouseIds.includes(input.warehouseId) ||
    (input.routeWarehouseSelectable && input.routeWarehouseIds.length === 0)
  );
}

/**
 * _inverse_buy_to_resupply (stock.py:88-98): setting the flag links or
 * unlinks the warehouse on the buy route, keeping the other warehouses.
 */
export function computeBuyRouteWarehouseIds(input: {
  readonly warehouseId: bigint;
  readonly buyToResupply: boolean;
  readonly routeWarehouseIds: readonly bigint[];
}): bigint[] {
  if (input.buyToResupply) {
    return input.routeWarehouseIds.includes(input.warehouseId)
      ? [...input.routeWarehouseIds]
      : [...input.routeWarehouseIds, input.warehouseId];
  }
  return input.routeWarehouseIds.filter((id) => id !== input.warehouseId);
}

export interface BuyRuleValuesInput {
  readonly receptionSteps: string;
  readonly buyToResupply: boolean;
  readonly companyId: bigint;
  readonly pickingTypeId: bigint;
  readonly routeId: bigint;
  readonly locationDestId: bigint;
  /** _format_rulename(location, false, 'Buy'). */
  readonly ruleName: string;
}

export interface BuyRuleValues {
  readonly createValues: {
    readonly action: 'buy';
    readonly pickingTypeId: bigint;
    readonly companyId: bigint;
    readonly routeId: bigint;
    readonly propagateCancel: boolean;
  };
  readonly updateValues: {
    readonly active: boolean;
    readonly name: string;
    readonly locationDestId: bigint;
    readonly propagateCancel: boolean;
  };
}

/**
 * _generate_global_route_rules_values (stock.py:107-129), buy rule: the rule
 * depends on the reception steps and the buy-to-resupply flag; it propagates
 * cancellation unless the receipt is a single step.
 */
export function buildBuyRuleValues(input: BuyRuleValuesInput): BuyRuleValues {
  const propagateCancel = input.receptionSteps !== 'one_step';
  return {
    createValues: {
      action: 'buy',
      pickingTypeId: input.pickingTypeId,
      companyId: input.companyId,
      routeId: input.routeId,
      propagateCancel,
    },
    updateValues: {
      active: input.buyToResupply,
      name: input.ruleName,
      locationDestId: input.locationDestId,
      propagateCancel,
    },
  };
}

/**
 * _get_all_routes (stock.py:130-133): the warehouse routes plus the buy route
 * of the warehouses that buy to resupply.
 */
export function computeAllRouteIds(input: {
  readonly warehouseRouteIds: readonly bigint[];
  readonly warehouses: readonly {
    readonly buyToResupply: boolean;
    readonly buyPullRouteId: bigint | null;
  }[];
}): bigint[] {
  const routes = [...input.warehouseRouteIds];
  for (const warehouse of input.warehouses) {
    if (!warehouse.buyToResupply || warehouse.buyPullRouteId === null) continue;
    if (!routes.includes(warehouse.buyPullRouteId)) routes.push(warehouse.buyPullRouteId);
  }
  return routes;
}

/**
 * _update_name_and_code (stock.py:146-153): renaming a warehouse renames its
 * buy rule by replacing the first occurrence of the warehouse name.
 */
export function renameBuyRule(input: {
  readonly ruleName: string;
  readonly warehouseName: string;
  readonly newName: string | null;
}): string {
  if (!input.newName) return input.ruleName;
  return input.ruleName.replace(input.warehouseName, input.newName);
}
