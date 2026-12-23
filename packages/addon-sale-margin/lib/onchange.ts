// sale.order.line margin onchanges (odoo-old/addons/sale_margin/models/
// sale_order_line.py:77-109) and _set_price_incl_taxes (:144-163).
//
// The onchanges are planned, not written: each returns what the form should do
// (nothing, an error to raise, or a tax-excluded price to set). Odoo raises
// UserError; the caller decides how to fail. _prepare_base_line_for_taxes_computation
// (:152-154) is the caller's adapter, so computePriceInclTaxes takes the
// prepared pkg-tax base line.

import { floatCompare } from '@odoo/addon-uom';
import { compareCurrencyAmounts } from '@odoo/pkg-currency';
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';
import { pythonSum } from '@odoo/pkg-tax/python-sum';

import {
  computeMarginDiscount,
  computeMarginProductQty,
  computeMarginSubtotal,
  MARGIN_PERCENT_PRECISION,
} from './sale-order-line';

import type { BaseLineInput, CompanyInput } from '@odoo/pkg-tax';
import type { MarginLineInput } from './sale-order-line';

export const MARGIN_100_DISCOUNT_ERROR =
  'You cannot change the margin of a line with a 100% discount.';

export const MARGIN_100_PERCENT_COST_ERROR =
  'If the cost is not 0, it is not possible to set the margin to 100%';

/** What an onchange does: nothing, a UserError to raise, or a price to set. */
export type MarginOnchangeResult =
  | { readonly action: 'none' }
  | { readonly action: 'error'; readonly message: string }
  | { readonly action: 'setPrice'; readonly price: number };

export interface MarginOnchangeInput extends MarginLineInput {
  /** The margin the user typed. */
  readonly margin: number;
  readonly purchasePrice: number;
  /** The discount in percent. */
  readonly discount: number;
  /** currency_id.rounding, for currency_id.compare_amounts. */
  readonly currencyRounding: number;
}

/**
 * _onchange_margin (:77-92): nothing without a quantity or when the margin is
 * the computed one; an error at a 100% discount; else the tax-excluded price
 * (margin / quantity + cost) / discount.
 */
export function planMarginOnchange(input: MarginOnchangeInput): MarginOnchangeResult {
  const productQty = computeMarginProductQty(input);
  if (productQty === 0) return { action: 'none' };
  const computedMargin = computeMarginSubtotal(input) - input.purchasePrice * productQty;
  if (compareCurrencyAmounts(computedMargin, input.margin, input.currencyRounding) === 0) {
    return { action: 'none' };
  }
  const discount = computeMarginDiscount(input.discount);
  if (discount === 0) return { action: 'error', message: MARGIN_100_DISCOUNT_ERROR };
  const marginPerQty = input.margin / productQty;
  return {
    action: 'setPrice',
    price: (marginPerQty + input.purchasePrice) / discount,
  };
}

export interface MarginPercentOnchangeInput {
  /** The current line margin. */
  readonly margin: number;
  /** The margin percentage the user typed. */
  readonly marginPercent: number;
  readonly purchasePrice: number;
  /** The discount in percent. */
  readonly discount: number;
  /** _get_subtotal(). */
  readonly subtotal: number;
}

/**
 * _onchange_margin_percent (:94-109): nothing without a subtotal or when the
 * percentage is the computed one; an error for 100% with a non-zero cost; else
 * the tax-excluded price cost / ((1 - percentage) * discount). At exactly 100%
 * with no cost nothing is assigned.
 */
export function planMarginPercentOnchange(input: MarginPercentOnchangeInput): MarginOnchangeResult {
  if (input.subtotal === 0) return { action: 'none' };
  if (
    floatCompare(input.marginPercent, input.margin / input.subtotal, {
      precisionDigits: MARGIN_PERCENT_PRECISION,
    }) === 0
  ) {
    return { action: 'none' };
  }
  if (input.purchasePrice !== 0 && input.marginPercent === 1) {
    return { action: 'error', message: MARGIN_100_PERCENT_COST_ERROR };
  }
  if (input.marginPercent === 1) return { action: 'none' };
  const discount = computeMarginDiscount(input.discount);
  return {
    action: 'setPrice',
    price: input.purchasePrice / ((1 - input.marginPercent) * discount),
  };
}

/**
 * _set_price_incl_taxes (:144-163): the value assigned to price_unit, the raw
 * tax-excluded total of the base line plus the raw amount of every tax whose
 * original price include is true. The base line is prepared by the caller
 * (quantity 1, discount 0, the computed price, special_mode total_excluded).
 */
export function computePriceInclTaxes(baseLine: BaseLineInput, company: CompanyInput): number {
  const [line] = computeBaseLinesTaxDetails([baseLine], company);
  const taxDetails = line.taxDetails;
  return (
    taxDetails.rawTotalExcludedCurrency +
    pythonSum(
      taxDetails.taxesData
        .filter((taxData) => taxData.originalPriceInclude)
        .map((taxData) => taxData.rawTaxAmountCurrency),
    )
  );
}
