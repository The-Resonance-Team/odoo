// Pure parts of pos_stock's `pos.config`, `res.company` and
// `product.template` extensions: selections, defaults, the warehouse
// decision and the limited-product loading priority.

export type UpdateStockQuantitiesSetting = 'closing' | 'real';

export const UPDATE_STOCK_QUANTITIES_SELECTION = [
  { value: 'closing', label: 'At the session closing' },
  { value: 'real', label: 'In real time' },
] as const;

export const DEFAULT_UPDATE_STOCK_QUANTITIES: UpdateStockQuantitiesSetting = 'real';

export const PICKING_POLICY_SELECTION = [
  { value: 'direct', label: 'As soon as possible, with back orders' },
  { value: 'one', label: 'When all products are ready' },
] as const;

export const DEFAULT_PICKING_POLICY = 'direct' as const;

export type PickingPolicy = (typeof PICKING_POLICY_SELECTION)[number]['value'];

/**
 * `pos.config._compute_warehouse_id`: the operation type's warehouse wins,
 * otherwise the company's default warehouse.
 */
export function computeWarehouseId(input: {
  pickingTypeWarehouseId: number | null;
  defaultWarehouseId: number | null;
}): number | null {
  return input.pickingTypeWarehouseId ?? input.defaultWarehouseId;
}

/** The `picking_type_id` field domain: outgoing types of the company. */
export function pickingTypeDomain(companyId: number): Array<[string, string, string | number]> {
  return [
    ['code', '=', 'outgoing'],
    ['warehouse_id.company_id', '=', companyId],
  ];
}

/** `pos.session._get_default_session_vals`: the company setting decides. */
export function computeUpdateStockAtClosing(setting: UpdateStockQuantitiesSetting): boolean {
  return setting === 'closing';
}

/**
 * `product.template.get_product_info_pos`: sort warehouses so the config's
 * operation-type warehouse comes first. A stable sort keeps the search order
 * for the rest.
 */
export function sortWarehousesForConfig<T extends { id: number }>(
  warehouses: readonly T[],
  configWarehouseId: number | null,
): T[] {
  return [...warehouses].sort(
    (left, right) => Number(left.id !== configWarehouseId) - Number(right.id !== configWarehouseId),
  );
}

export interface ProductTemplateLoadCandidate {
  /** Stored `is_favorite`; null is the SQL NULL. */
  isFavorite: boolean | null;
  type: string;
  /** Latest `stock.move.line.write_date` for the template, or null. */
  lastStockMoveDate: string | null;
  writeDate: string | null;
}

function compareDescendingNullable(
  left: string | null,
  right: string | null,
  nullsLast: boolean,
): number {
  if (left === right) {
    return 0;
  }
  if (left === null) {
    return nullsLast ? 1 : -1;
  }
  if (right === null) {
    return nullsLast ? -1 : 1;
  }
  return right.localeCompare(left);
}

/**
 * `product.template._get_load_product_template_sql` ORDER BY, as a comparator
 * (negative means left loads first):
 * `is_favorite DESC NULLS LAST`, service type first, latest stock move
 * `DESC NULLS LAST`, then `write_date DESC` (PostgreSQL's DESC default is
 * NULLS FIRST).
 */
export function compareProductTemplateLoadPriority(
  left: ProductTemplateLoadCandidate,
  right: ProductTemplateLoadCandidate,
): number {
  const favorite = Number(Boolean(right.isFavorite)) - Number(Boolean(left.isFavorite));
  if (favorite !== 0) {
    return favorite;
  }
  const service = Number(right.type === 'service') - Number(left.type === 'service');
  if (service !== 0) {
    return service;
  }
  const stockMove = compareDescendingNullable(
    left.lastStockMoveDate,
    right.lastStockMoveDate,
    true,
  );
  if (stockMove !== 0) {
    return stockMove;
  }
  return compareDescendingNullable(left.writeDate, right.writeDate, false);
}
