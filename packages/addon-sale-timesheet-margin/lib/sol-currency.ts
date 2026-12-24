// Pure port of sale.order.line._convert_to_sol_currency
// (odoo-old/addons/sale/models/sale_order_line.py:2224-2245), called by the
// sale_timesheet_margin purchase-price recompute (:42-43).
// The ORM records, company root resolution and res.currency.rate rows stay
// with the caller; rate selection is pkg-currency's.

import { convertUnrounded } from '@odoo/pkg-currency';

import type { RateRow } from '@odoo/pkg-currency';

export interface SolCurrencyConversionFields {
  /** product_id.cost_currency_id; null for Odoo's False. */
  readonly fromCurrencyId: bigint | null;
  /** line.currency_id; null falls back to the order currency. */
  readonly lineCurrencyId: bigint | null;
  /** order_id.currency_id. */
  readonly orderCurrencyId: bigint | null;
  /** res.currency.rate rows for pkg-currency's selectRate. */
  readonly rateRows: readonly RateRow[];
  /** Root of the conversion company (line, order, or environment company). */
  readonly rootCompanyId: bigint;
  /** order_id.date_order as an ISO calendar day. */
  readonly orderDate: string;
}

export interface SolCurrencyInput extends SolCurrencyConversionFields {
  readonly amount: number;
}

/**
 * _convert_to_sol_currency: convert from the cost currency to the line
 * currency, or the order currency when the line has none. A missing source
 * or target currency, or the same currency, returns the amount unchanged.
 * Odoo calls _convert(..., round=False), so no rounding is applied.
 */
export function convertToSolCurrency(input: SolCurrencyInput): number {
  const toCurrencyId = input.lineCurrencyId ?? input.orderCurrencyId;
  if (
    input.fromCurrencyId === null ||
    toCurrencyId === null ||
    input.fromCurrencyId === toCurrencyId
  ) {
    return input.amount;
  }
  return convertUnrounded(
    input.amount,
    input.fromCurrencyId,
    toCurrencyId,
    input.rateRows,
    input.rootCompanyId,
    input.orderDate,
  );
}
