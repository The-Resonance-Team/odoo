// Pure ports of the Odoo 20 sale_stock warehouse decisions of sale.order.
// Source: odoo-old/addons/sale_stock/models/sale_order.py (pinned
// 67611077d3ee). The recordsets, searches and translated warnings stay in
// the caller.

// ---------------------------------------------------------------------------
// _check_warehouse (:129-150)
// ---------------------------------------------------------------------------

export interface WarehouseCheckLine {
  /** order_line.product_id.type. */
  readonly productType: string;
  /** order_line.route_ids.company_id, resolved as the first route company. */
  readonly routeCompanyId: bigint | null;
  /** order_line.company_id. */
  readonly companyId: bigint;
}

export interface WarehouseCheckOrder {
  readonly state: string;
  readonly warehouseId: bigint | null;
  readonly companyId: bigint;
  readonly lines: readonly WarehouseCheckLine[];
}

export interface WarehouseCheckInput {
  readonly orders: readonly WarehouseCheckOrder[];
  /** Companies that own at least one warehouse (the _read_group result). */
  readonly companyIdsWithWarehouse: readonly bigint[];
  /** Companies of the warehouses found for the lines' other companies. */
  readonly otherCompanyWarehouseCompanyIds: readonly bigint[];
}

export interface WarehouseCheckResult {
  /** The UserError Odoo raises, or null. */
  readonly error: 'warehouse-required' | 'warehouse-other-company' | null;
  /** Companies whose _warehouse_redirect_warning() Odoo calls, in line order. */
  readonly redirectWarningCompanyIds: readonly bigint[];
}

/**
 * _check_warehouse (sale_order.py:129-150): a confirmed order without a
 * warehouse needs one, but only when its company has a warehouse at all.
 * Non-consumable lines are skipped. A line whose route belongs to another
 * company defers to the final check: every such company must own a warehouse.
 * The constraint runs per order line, so the first missing-warehouse order
 * wins, like the raised UserError.
 */
export function checkWarehouse(input: WarehouseCheckInput): WarehouseCheckResult {
  const redirectWarningCompanyIds: bigint[] = [];
  const otherCompanyIds = new Set<bigint>();
  const companyIdsWithWarehouse = new Set(input.companyIdsWithWarehouse);
  for (const order of input.orders) {
    if (order.state === 'draft' || order.state === 'cancel' || order.warehouseId !== null) continue;
    for (const line of order.lines) {
      if (line.productType !== 'consu') continue;
      if (line.routeCompanyId !== null && line.routeCompanyId !== line.companyId) {
        otherCompanyIds.add(line.routeCompanyId);
        continue;
      }
      if (companyIdsWithWarehouse.has(order.companyId)) {
        return { error: 'warehouse-required', redirectWarningCompanyIds };
      }
      redirectWarningCompanyIds.push(order.companyId);
    }
  }
  const warehouseCompanyIds = new Set(input.otherCompanyWarehouseCompanyIds);
  for (const companyId of otherCompanyIds) {
    if (!warehouseCompanyIds.has(companyId)) {
      return { error: 'warehouse-other-company', redirectWarningCompanyIds };
    }
  }
  return { error: null, redirectWarningCompanyIds };
}

// ---------------------------------------------------------------------------
// _compute_warehouse_id (:215-225)
// ---------------------------------------------------------------------------

export interface WarehouseComputeInput {
  readonly state: string;
  /** True for a record without ids (a new record). */
  readonly isNew: boolean;
  /** ir.default for sale.order.warehouse_id, null when unset. */
  readonly defaultWarehouseId: bigint | null;
  /** user._get_default_warehouse_id() for the order company. */
  readonly userDefaultWarehouseId: bigint | null;
}

export interface WarehouseComputeResult {
  /** False when the compute leaves the current value untouched. */
  readonly assigned: boolean;
  readonly warehouseId: bigint | null;
}

/**
 * _compute_warehouse_id (sale_order.py:215-225): only a draft/sent order (or a
 * new record) takes a warehouse, from the model default when set, otherwise
 * from the user default.
 */
export function computeWarehouseId(input: WarehouseComputeInput): WarehouseComputeResult {
  if (input.state !== 'draft' && input.state !== 'sent' && !input.isNew) {
    return { assigned: false, warehouseId: null };
  }
  return { assigned: true, warehouseId: input.defaultWarehouseId ?? input.userDefaultWarehouseId };
}
