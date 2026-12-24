// Pure parts of pos_stock's `pos.order.line` extension: product costing,
// pack-lot command normalization, procurement dates and values, tracked-line
// grouping and the existing-lots query shape.

import { applyUtcOffset, dateToUtcMs, formatUtcDateTime, type OdooCommand } from './common';

export interface ProductCostInput {
  hasMoves: boolean;
  isStorableFifoAvco: boolean;
  /** `moves._get_price_unit(...)` for the selected moves. */
  productCost: number;
  costCurrencyIsZero: boolean;
  valuedQtySum: number;
  refundedLine: { totalCost: number; qty: number } | null;
  standardPrice: number;
}

/**
 * `_get_product_cost`: for a storable FIFO/AVCO line with moves and a zero cost
 * in a zero-valued move, fall back to the refunded line's unit cost or the
 * standard price. A null result means the base implementation decides.
 */
export function computeProductCost(input: ProductCostInput): number | null {
  if (!input.hasMoves || !input.isStorableFifoAvco) {
    return null;
  }
  if (input.costCurrencyIsZero && input.valuedQtySum === 0) {
    if (input.refundedLine) {
      return input.refundedLine.totalCost / input.refundedLine.qty;
    }
    return input.standardPrice;
  }
  return input.productCost;
}

/**
 * `pos.order.line.write`: a pack lot command carrying `server_id` is rewritten
 * to use it as the record id and drop the extra key.
 */
export function normalizePackLotCommands(commands: readonly OdooCommand[]): OdooCommand[] {
  return commands.map((command) => {
    const [operation, _recordId, values] = command;
    const serverId = values?.server_id;
    if (!serverId) {
      return command;
    }
    const { server_id: _serverId, ...rest } = values;
    return [operation, serverId as number, rest];
  });
}

/**
 * `_prepare_procurement_values`: a shipping date is a local midnight date, so
 * convert it to UTC with the user's offset; otherwise the order date is used.
 */
export function computeProcurementDeadline(input: {
  shippingDate: string | null;
  dateOrder: string;
  utcOffsetMinutes: number;
}): string {
  if (!input.shippingDate) {
    return input.dateOrder;
  }
  const localMidnight = dateToUtcMs(input.shippingDate);
  return formatUtcDateTime(applyUtcOffset(localMidnight, input.utcOffsetMinutes));
}

export interface ProcurementValues {
  date_planned: string;
  date_deadline: string;
  route_ids: number[];
  warehouse_id: number | false;
  partner_id: number | false;
  company_id: number;
  reference_ids: number[];
}

/** `_prepare_procurement_values` values, with the deadline already resolved. */
export function buildProcurementValues(input: {
  deadline: string;
  routeIds: readonly number[];
  warehouseId: number | null;
  partnerId: number | null;
  companyId: number;
  referenceIds: readonly number[];
}): ProcurementValues {
  return {
    date_planned: input.deadline,
    date_deadline: input.deadline,
    route_ids: [...input.routeIds],
    warehouse_id: input.warehouseId ?? false,
    partner_id: input.partnerId ?? false,
    company_id: input.companyId,
    reference_ids: [...input.referenceIds],
  };
}

/** `_launch_stock_rule_from_pos_order_lines`: only consumables with a quantity. */
export function shouldProcureLine(input: { productType: string; qtyIsZero: boolean }): boolean {
  return input.productType === 'consu' && !input.qtyIsZero;
}

/** Groups tracked order lines by product, preserving first-seen order. */
export function groupTrackedLinesByProduct(
  lines: readonly { productId: number; id: number }[],
): Map<number, number[]> {
  const groups = new Map<number, number[]>();
  for (const line of lines) {
    const group = groups.get(line.productId);
    if (group) {
      group.push(line.id);
    } else {
      groups.set(line.productId, [line.id]);
    }
  }
  return groups;
}

/**
 * `get_existing_lots` domain: company (or no company), product, internal child
 * locations, positive quantity and an actual lot.
 */
export function buildExistingLotsDomain(input: {
  companyId: number;
  productId: number;
  locationIds: readonly number[];
}): Array<string | [string, string, string | number | boolean | number[]]> {
  return [
    '|',
    ['company_id', '=', false],
    ['company_id', '=', input.companyId],
    ['product_id', '=', input.productId],
    ['location_id', 'in', [...input.locationIds]],
    ['quantity', '>', 0],
    ['lot_id', '!=', false],
  ];
}

export interface ExistingLot {
  id: number;
  name: string;
  product_qty: number;
  expiration_date: string | false;
}

/**
 * `get_existing_lots` result: one row per lot with its summed quantity, and
 * the expiration date only when the lot model has that field.
 */
export function formatExistingLots(
  groups: readonly {
    lotId: number | null;
    lotName: string;
    totalQuantity: number;
    expirationDate?: string | null;
  }[],
  hasExpirationDate: boolean,
): ExistingLot[] {
  return groups
    .filter((group) => group.lotId !== null)
    .map((group) => ({
      id: group.lotId as number,
      name: group.lotName,
      product_qty: group.totalQuantity,
      expiration_date: hasExpirationDate ? (group.expirationDate ?? false) : false,
    }));
}

/** `_get_stock_moves_to_consider`: only the moves of the given product. */
export function selectMovesForProduct<T extends { productId: number }>(
  moves: readonly T[],
  productId: number,
): T[] {
  return moves.filter((move) => move.productId === productId);
}

/** `_should_update_quantity_on_product`: PoS stock disables the base update. */
export const SHOULD_UPDATE_QUANTITY_ON_PRODUCT = false;

/** `_prepare_refund_data`: the refund copies the pack lots without their ids. */
export function refundPackLotValues(
  packLots: readonly { lotName: string | null }[],
): Array<{ lot_name: string | null }> {
  return packLots.map((lot) => ({ lot_name: lot.lotName }));
}
