// The Form simulation of the sale_margin onchange tests: after the onchange
// writes price_unit, the stored computes refresh margin and margin_percent.
// These helpers do the same with the pure functions and pkg-tax, so each
// assertion is the arithmetic the form performs, not a claim about the
// browser form itself. Expectations come from
// odoo-old/addons/sale_margin/tests/test_sale_margin.py.
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';
import type { TaxInput } from '@odoo/pkg-tax';

import {
  computeLineMargin,
  computeLineMarginPercent,
  computePriceInclTaxes,
  planMarginOnchange,
  planMarginPercentOnchange,
} from '../index';

import { baseLine, company, currency } from './helpers';

export interface OnchangeValues {
  readonly margin: number;
  readonly margin_percent: number;
  readonly price_unit: number;
  readonly purchase_price?: number;
}

export interface LineState {
  readonly priceUnit: number;
  readonly purchasePrice: number;
  readonly quantity: number;
  readonly discount: number;
  readonly taxes: readonly TaxInput[];
  readonly documentTaxMode?: 'tax_included' | 'tax_excluded';
}

export function initialLine(taxes: readonly TaxInput[] = []): LineState {
  return { priceUnit: 100, purchasePrice: 50, quantity: 1, discount: 0, taxes };
}

export function subtotalOf(state: LineState): number {
  const [line] = computeBaseLinesTaxDetails(
    [
      baseLine({
        priceUnit: state.priceUnit,
        quantity: state.quantity,
        discount: state.discount,
        taxes: state.taxes,
        documentTaxMode: state.documentTaxMode ?? null,
      }),
    ],
    company,
  );
  return line.taxDetails.totalExcludedCurrency;
}

export function marginValues(state: LineState): { margin: number; marginPercent: number | null } {
  const subtotal = subtotalOf(state);
  const margin = computeLineMargin({
    priceUnit: state.priceUnit,
    priceSubtotal: subtotal,
    productUomQty: state.quantity,
    qtyDelivered: 0,
    purchasePrice: state.purchasePrice,
  });
  return { margin, marginPercent: computeLineMarginPercent(margin, subtotal) };
}

function priceFor(state: LineState, plan: ReturnType<typeof planMarginOnchange>): LineState {
  if (plan.action !== 'setPrice') return state;
  const priceUnit = computePriceInclTaxes(
    baseLine({
      priceUnit: plan.price,
      quantity: 1,
      discount: 0,
      taxes: state.taxes,
      specialMode: 'total_excluded',
      documentTaxMode: state.documentTaxMode ?? null,
    }),
    company,
  );
  return { ...state, priceUnit };
}

export function setMargin(state: LineState, margin: number): LineState {
  return priceFor(
    state,
    planMarginOnchange({
      margin,
      purchasePrice: state.purchasePrice,
      discount: state.discount,
      currencyRounding: currency.rounding,
      priceUnit: state.priceUnit,
      priceSubtotal: subtotalOf(state),
      productUomQty: state.quantity,
      qtyDelivered: 0,
    }),
  );
}

export function setMarginPercent(state: LineState, marginPercent: number): LineState {
  const { margin } = marginValues(state);
  return priceFor(
    state,
    planMarginPercentOnchange({
      margin,
      marginPercent,
      purchasePrice: state.purchasePrice,
      discount: state.discount,
      subtotal: subtotalOf(state),
    }),
  );
}

function expectAlmost(actual: number, expected: number, delta: number, label: string): void {
  if (!(Math.abs(actual - expected) <= delta)) {
    throw new Error(`${label}: ${actual} is not within ${delta} of ${expected}`);
  }
}

export function expectValues(state: LineState, expected: OnchangeValues): void {
  const values = marginValues(state);
  expectAlmost(values.margin, expected.margin, 0.02, 'margin');
  expectAlmost(values.marginPercent ?? NaN, expected.margin_percent, 0.01, 'margin_percent');
  expectAlmost(state.priceUnit, expected.price_unit, 0.02, 'price_unit');
  if (expected.purchase_price !== undefined) {
    expectAlmost(state.purchasePrice, expected.purchase_price, 0.02, 'purchase_price');
  }
}
