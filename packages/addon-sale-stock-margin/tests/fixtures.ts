// Shared plain-value fixtures and the sale_margin margin formulas used to
// express the expectations of odoo-old/addons/sale_stock_margin/tests/.
// sale_margin itself has no package yet, so these helpers are test-local.

import { floatRound, type UnitOfMeasure } from '@odoo/addon-uom';
import type { RateRow } from '@odoo/pkg-currency';

import {
  computeSaleStockMarginPurchasePrice,
  type SaleStockMarginPurchasePriceInput,
  type SolCurrencyConversion,
} from '../index';

export const UNIT: UnitOfMeasure = { id: 1n, factor: 1 };
export const PACK_OF_6: UnitOfMeasure = { id: 2n, factor: 6 };

export const USD = 1n;
export const EUR = 2n;
export const COMPANY_1 = 10n;
export const COMPANY_2 = 20n;
export const DAY = '2026-12-23';

export function rates(
  usdRate: number,
  eurRate: number,
  company: bigint | null = COMPANY_1,
): readonly RateRow[] {
  return [
    { currency: USD, company, day: DAY, rate: usdRate },
    { currency: EUR, company, day: DAY, rate: eurRate },
  ];
}

export function conversion(overrides: Partial<SolCurrencyConversion> = {}): SolCurrencyConversion {
  return {
    fromCurrencyId: USD,
    toCurrencyId: USD,
    rateRows: [],
    rootCompanyId: COMPANY_1,
    day: DAY,
    ...overrides,
  };
}

export function lineInput(
  overrides: Partial<SaleStockMarginPurchasePriceInput> = {},
): SaleStockMarginPurchasePriceInput {
  return {
    moveStates: ['done'],
    costMethod: 'fifo',
    qtyDelivered: 0,
    productUomQty: 1,
    standardPrice: 10,
    priceUnitFromDelivery: 10,
    productUom: UNIT,
    lineUom: UNIT,
    conversion: conversion(),
    ...overrides,
  };
}

/** sale_margin/models/sale_order_line.py:47-58 (_get_subtotal / _get_product_qty). */
export function lineSubtotal(args: {
  priceUnit: number;
  priceSubtotal: number;
  qtyDelivered: number;
  productUomQty: number;
}): number {
  return args.qtyDelivered && !args.productUomQty
    ? args.priceUnit * args.qtyDelivered
    : args.priceSubtotal;
}

/** sale_margin/models/sale_order_line.py:60-68 (_compute_margin). */
export function lineMargin(args: {
  priceUnit: number;
  priceSubtotal: number;
  qtyDelivered: number;
  productUomQty: number;
  purchasePrice: number;
}): number {
  const qty = args.qtyDelivered && !args.productUomQty ? args.qtyDelivered : args.productUomQty;
  return lineSubtotal(args) - args.purchasePrice * qty;
}

/** sale_margin/models/sale_order_line.py:71-79 (_compute_margin_percent, precision 4). */
export function lineMarginPercent(margin: number, subtotal: number): number | null {
  return subtotal ? floatRound(margin / subtotal, { precisionDigits: 4 }) : null;
}

interface LineExpectation {
  readonly purchasePrice: number;
  readonly margin: number;
  readonly marginPercent?: number | null;
}

export function evaluate(args: {
  priceUnit: number;
  priceSubtotal?: number;
  qtyDelivered: number;
  productUomQty: number;
  superPurchasePrice?: number;
  existingPurchasePrice?: number;
  overrides?: Parameters<typeof lineInput>[0];
}): LineExpectation {
  const priceSubtotal = args.priceSubtotal ?? args.priceUnit * args.productUomQty;
  const base = {
    priceUnit: args.priceUnit,
    priceSubtotal,
    qtyDelivered: args.qtyDelivered,
    productUomQty: args.productUomQty,
  };
  const decision = computeSaleStockMarginPurchasePrice(
    lineInput({
      qtyDelivered: args.qtyDelivered,
      productUomQty: args.productUomQty,
      ...args.overrides,
    }),
  );
  const purchasePrice =
    decision.kind === 'delivery'
      ? decision.purchasePrice
      : decision.kind === 'delegate'
        ? (args.superPurchasePrice ?? 0)
        : (args.existingPurchasePrice ?? 0);
  const margin = lineMargin({ ...base, purchasePrice });
  return {
    purchasePrice,
    margin,
    marginPercent: lineMarginPercent(margin, lineSubtotal(base)),
  };
}
