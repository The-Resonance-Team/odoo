// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.warehouse extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_warehouse.py

export interface WarehouseDropshipFlag {
  readonly id: bigint;
  readonly subcontractingToResupply: boolean;
  readonly active: boolean;
}

export function partitionWarehousesForDropshipSubcontractRules(
  warehouses: readonly WarehouseDropshipFlag[],
): {
  readonly dropship: readonly bigint[];
  readonly noDropship: readonly bigint[];
} {
  const dropship: bigint[] = [];
  const noDropship: bigint[] = [];
  for (const warehouse of warehouses) {
    if (warehouse.subcontractingToResupply && warehouse.active) dropship.push(warehouse.id);
    else noDropship.push(warehouse.id);
  }
  return { dropship, noDropship };
}

export function computeDropshipSubcontractorPickTypeActive(
  pullRuleCountForCompany: number,
): boolean {
  return pullRuleCountForCompany > 0;
}

export function computeDropshippingRouteActive(totalPullRuleCount: number): boolean {
  return totalPullRuleCount > 0;
}

export interface GlobalRoutePullRuleValues {
  readonly procureMethod: string;
  readonly action: string;
  readonly auto: string;
}

export function getGlobalRoutePullRuleDefaults(): GlobalRoutePullRuleValues {
  return { procureMethod: 'make_to_order', action: 'pull', auto: 'manual' };
}
