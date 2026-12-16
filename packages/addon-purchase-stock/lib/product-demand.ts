// Pure ports of Odoo 20 purchase_stock product demand computes.
// Source: odoo-old/addons/purchase_stock/models/product.py
//   _compute_monthly_demand    :108-135
//   _get_monthly_demand_moves_location_domain :137-162
//   _get_monthly_demand_range  :221-247
//   get_routes_actions         :249-253
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface MonthlyDemandRange {
  readonly start: Date;
  readonly limit: Date;
}

// Odoo's datetime.now() is naive local time; the pure port takes it as input.
// relativedelta keeps the day when the target month is shorter, so the day is
// clamped instead of JavaScript's overflow into the next month.
function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const firstOfMonth = new Date(
    Date.UTC(
      year,
      month,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth() + 1, 0),
  ).getUTCDate();
  firstOfMonth.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return firstOfMonth;
}

/**
 * _get_monthly_demand_range (product.py:221-247): the demand window of a
 * suggestion period. A missing, actual-demand or 30-days basis is the last 30
 * days; one week, three months and one year are relative; any other value is a
 * named month of last year (M+1, M+2 or the quarter starting there), whose end
 * is one month (or three for the quarter) after its start.
 */
export function getMonthlyDemandRange(basedOn: string | null, now: Date): MonthlyDemandRange {
  let start = new Date(now.getTime());
  let limit = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
  );
  const day = 24 * 60 * 60 * 1000;
  if (!basedOn || basedOn === 'actual_demand' || basedOn === '30_days') {
    start = new Date(start.getTime() - 30 * day);
  } else if (basedOn === 'one_week') {
    start = new Date(start.getTime() - 7 * day);
  } else if (basedOn === 'three_months') {
    start = addMonths(start, -3);
  } else if (basedOn === 'one_year') {
    start = addMonths(start, -12);
  } else {
    start = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1));
    if (basedOn === 'last_year_m_plus_1') start = addMonths(start, 1);
    else if (basedOn === 'last_year_m_plus_2') start = addMonths(start, 2);
    limit = basedOn === 'last_year_quarter' ? addMonths(start, 3) : addMonths(start, 1);
  }
  return { start, limit };
}

/** _compute_monthly_demand's factor (product.py:127-133). */
export function computeMonthlyDemandFactor(basedOn: string): number {
  if (basedOn === 'one_year') return 12;
  if (basedOn === 'three_months' || basedOn === 'last_year_quarter') return 3;
  if (basedOn === 'one_week') return 7 / (365.25 / 12);
  return 1;
}

export interface MonthlyDemandMove {
  readonly productId: bigint;
  readonly productQty: number;
  readonly date: Date;
  /** stock.move.state; only waiting, assigned, confirmed, partially_available and done count. */
  readonly state: string;
  readonly locationWarehouseId: bigint | null;
  readonly locationDestUsage: string;
  readonly locationDestWarehouseId: bigint | null;
  readonly forecastedLocationUsage: string | null;
  readonly forecastedLocationWarehouseId: bigint | null;
  readonly hasMoveDestIds: boolean;
}

/**
 * _get_monthly_demand_moves_location_domain (product.py:137-162): the moves
 * that count as demand. Without a warehouse: delivered to a customer,
 * production or transit, or forecast there with no destination move. With a
 * warehouse: leaving it (or forecast out of it with no destination move), and
 * not ending in inventory or at a supplier. A null warehouse on a move never
 * equals the requested warehouse, like SQL inequality.
 */
export function matchesMonthlyDemandLocation(input: {
  readonly warehouseId: bigint | null;
  readonly move: MonthlyDemandMove;
}): boolean {
  const move = input.move;
  if (input.warehouseId === null) {
    if (['customer', 'production', 'transit'].includes(move.locationDestUsage)) return true;
    return (
      (move.forecastedLocationUsage === 'customer' ||
        move.forecastedLocationUsage === 'production') &&
      !move.hasMoveDestIds
    );
  }
  // Odoo's '!=' on a nullable many2one also matches NULL (a "not in" with the
  // field IS NULL branch), so a location outside every warehouse differs.
  const differs = (warehouseId: bigint | null): boolean =>
    warehouseId === null || warehouseId !== input.warehouseId;
  const leavesWarehouse =
    move.locationWarehouseId === input.warehouseId &&
    (differs(move.locationDestWarehouseId) ||
      (differs(move.forecastedLocationWarehouseId) && !move.hasMoveDestIds));
  if (!leavesWarehouse) return false;
  return !['inventory', 'supplier'].includes(move.locationDestUsage);
}

/**
 * _compute_monthly_demand (product.py:108-135): the sum of the demand moves in
 * the window, divided by the period factor, per product. The _read_group over
 * the domain is replaced by filtering the supplied moves.
 */
export function computeMonthlyDemand(input: {
  readonly basedOn: string;
  readonly now: Date;
  readonly moves: readonly MonthlyDemandMove[];
  readonly productIds: readonly bigint[];
  readonly warehouseId: bigint | null;
}): Map<bigint, number> {
  const range = getMonthlyDemandRange(input.basedOn, input.now);
  const factor = computeMonthlyDemandFactor(input.basedOn);
  const quantities = new Map<bigint, number>();
  for (const move of input.moves) {
    if (!input.productIds.includes(move.productId)) continue;
    if (!['waiting', 'assigned', 'confirmed', 'partially_available', 'done'].includes(move.state)) {
      continue;
    }
    if (
      move.date.getTime() < range.start.getTime() ||
      move.date.getTime() >= range.limit.getTime()
    ) {
      continue;
    }
    if (!matchesMonthlyDemandLocation({ warehouseId: input.warehouseId, move })) continue;
    quantities.set(move.productId, (quantities.get(move.productId) ?? 0) + move.productQty);
  }
  const result = new Map<bigint, number>();
  for (const productId of input.productIds) {
    result.set(productId, (quantities.get(productId) ?? 0) / factor);
  }
  return result;
}

/**
 * get_routes_actions (product.py:249-253): a product with a seller also
 * offers the buy route action.
 */
export function computeRoutesActions(input: {
  readonly currentActions: readonly string[];
  readonly sellerIds: readonly bigint[];
}): string[] {
  return input.sellerIds.length > 0 ? [...input.currentActions, 'buy'] : [...input.currentActions];
}
