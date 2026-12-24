// Pure parts of pos_stock's `pos.session` extension: picking counts, the
// closing picking plan, the rounding-difference decision and the stock
// valuation line values.

import { floatCompare } from './common';
import { computePickingCounts, type PickingCounts } from './order';

export type { PickingCounts };

/** `_compute_picking_count`: count the session pickings, flag any not done. */
export function computeSessionPickingCounts(pickingStates: readonly string[]): PickingCounts {
  return computePickingCounts(pickingStates);
}

export interface SessionClosingOrder {
  forceCreatePickingRealTime: boolean;
  shippingDate: string | null;
  partnerCustomerLocationId: number | null;
  lineIds: readonly number[];
}

export interface SessionClosingPicking {
  locationDestId: number;
  lineIds: number[];
}

function unionIds(base: readonly number[], extra: readonly number[]): number[] {
  const union = [...base];
  for (const id of extra) {
    if (!union.includes(id)) {
      union.push(id);
    }
  }
  return union;
}

/**
 * `_create_picking_at_end_of_session`: skip orders forced to real time or with
 * a shipping date, then group the remaining lines by destination location
 * (the customer location when set, else the session destination).
 */
export function planSessionClosingPickings(input: {
  pickingTypeDestinationId: number | null;
  fallbackPartnerLocationId: number;
  orders: readonly SessionClosingOrder[];
}): SessionClosingPicking[] {
  const sessionDestinationId = input.pickingTypeDestinationId ?? input.fallbackPartnerLocationId;
  const grouped = new Map<number, number[]>();
  for (const order of input.orders) {
    if (order.forceCreatePickingRealTime || order.shippingDate) {
      continue;
    }
    const destinationId = order.partnerCustomerLocationId ?? sessionDestinationId;
    grouped.set(destinationId, unionIds(grouped.get(destinationId) ?? [], order.lineIds));
  }
  return [...grouped].map(([locationDestId, lineIds]) => ({ locationDestId, lineIds }));
}

export interface RoundingDifference {
  kind: 'loss' | 'profit';
  name: 'Rounding line';
  accountKind: 'loss' | 'profit';
  debit: number;
  credit: number;
  amountCurrency: number;
}

/**
 * `_get_rounding_difference_vals`: with cash rounding, a negative amount is a
 * loss booked as a debit and a positive amount a profit booked as a credit.
 * The account ids and the actual amount helper stay with the caller.
 */
export function computeRoundingDifference(input: {
  cashRounding: boolean;
  amount: number;
  amountConverted: number;
  rounding: number;
}): RoundingDifference | null {
  if (!input.cashRounding) {
    return null;
  }
  if (floatCompare(0, input.amount, input.rounding) > 0) {
    return {
      kind: 'loss',
      name: 'Rounding line',
      accountKind: 'loss',
      debit: -input.amount,
      credit: 0,
      amountCurrency: -input.amountConverted,
    };
  }
  if (floatCompare(0, input.amount, input.rounding) < 0) {
    return {
      kind: 'profit',
      name: 'Rounding line',
      accountKind: 'profit',
      debit: 0,
      credit: input.amount,
      amountCurrency: input.amountConverted,
    };
  }
  return null;
}

/** Recordset union of move ids: base order kept, duplicates dropped. */
export function mergeMoveIds(base: readonly number[], extra: readonly number[]): number[] {
  return unionIds(base, extra);
}

/** `close_session_from_ui`: only orders without a computed total cost. */
export function selectOrdersForClosingCost<T extends { id: number; isTotalCostComputed: boolean }>(
  orders: readonly T[],
): T[] {
  return orders.filter((order) => !order.isTotalCostComputed);
}

/** `_prepare_session_closing_extra_line_commands`: incoming moves flip sign. */
export function computeSignedProductQty(convertedQty: number, isIn: boolean): number {
  return isIn ? -convertedQty : convertedQty;
}

export interface StockValuationMove {
  productDisplayName: string;
  expenseAccountId: number;
  stockAccountId: number;
  partnerId: number;
  signedProductQty: number;
  priceUnit: number;
}

/**
 * The expense and stock-valuation line values for one move. `Command.create`
 * wrapping stays with the caller.
 */
export function buildStockValuationLineVals(
  move: StockValuationMove,
): [Record<string, unknown>, Record<string, unknown>] {
  const amount = move.signedProductQty * move.priceUnit;
  return [
    {
      name: move.productDisplayName,
      account_id: move.expenseAccountId,
      partner_id: move.partnerId,
      quantity: move.signedProductQty,
      amount_currency: amount,
      balance: amount,
    },
    {
      name: move.productDisplayName,
      account_id: move.stockAccountId,
      partner_id: move.partnerId,
      quantity: -move.signedProductQty,
      amount_currency: -amount,
      balance: -amount,
    },
  ];
}

export interface PartialReversalLineValsInput {
  productName: string;
  expenseAccountId: number;
  stockAccountId: number;
  partnerId: number;
  currencyId: number;
  stockMoveValue: number;
}

/**
 * `_create_partial_reversal_move_from_session_closing`: the expense line
 * reverses the stock move value and the stock line restores it.
 */
export function buildPartialReversalLineVals(
  input: PartialReversalLineValsInput,
): [Record<string, unknown>, Record<string, unknown>] {
  const balance = -input.stockMoveValue;
  const name = `Stock variation for ${input.productName}`;
  return [
    {
      name,
      account_id: input.expenseAccountId,
      partner_id: input.partnerId,
      currency_id: input.currencyId,
      amount_currency: -balance,
      balance: -balance,
    },
    {
      name,
      account_id: input.stockAccountId,
      partner_id: input.partnerId,
      currency_id: input.currencyId,
      amount_currency: balance,
      balance,
    },
  ];
}
