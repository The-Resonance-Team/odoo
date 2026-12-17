import { describe, expect, test } from 'bun:test';

import {
  computeMarginContext,
  computeProductMargin,
  insertSpecialAggregates,
  invoiceStateFilters,
  isSpecialSumAggregate,
  sumSpecialAggregate,
} from '../index';

// Odoo source cases: odoo-old/addons/product_margin/tests/test_product_margin.py
// (test_product_margin, test_product_margin_negative_price_in_move_lines,
// test_product_margin_read_grouping_sets, test_sale_avg_price, test_aggregates).

describe('computeMarginContext', () => {
  test('defaults to the current year and open_paid (product_product.py:126-128)', () => {
    expect(computeMarginContext({}, '2026-12-17')).toEqual({
      dateFrom: '2026-01-01',
      dateTo: '2026-12-31',
      invoiceState: 'open_paid',
      companyId: null,
    });
  });

  test('explicit context values win, force_company is the company', () => {
    expect(
      computeMarginContext(
        { dateFrom: '2023-02-01', dateTo: '2023-03-01', invoiceState: 'paid', forceCompanyId: 7 },
        '2026-12-17',
      ),
    ).toEqual({
      dateFrom: '2023-02-01',
      dateTo: '2023-03-01',
      invoiceState: 'paid',
      companyId: 7,
    });
  });
});

describe('invoiceStateFilters', () => {
  test('each invoice state maps to its move and payment states (product_product.py:136-146)', () => {
    expect(invoiceStateFilters('paid')).toEqual({
      states: ['posted'],
      paymentStates: ['in_payment', 'paid', 'reversed'],
    });
    expect(invoiceStateFilters('open_paid')).toEqual({
      states: ['posted'],
      paymentStates: ['not_paid', 'in_payment', 'paid', 'reversed', 'partial'],
    });
    expect(invoiceStateFilters('draft_open_paid')).toEqual({
      states: ['posted', 'draft'],
      paymentStates: ['not_paid', 'in_payment', 'paid', 'reversed', 'partial'],
    });
    expect(invoiceStateFilters('other')).toEqual({ states: [], paymentStates: [] });
  });
});

describe('computeProductMargin', () => {
  test('the Odoo invoice example: turnover 20500, cost 4800, margin 15700 (test_product_margin)', () => {
    const values = computeProductMargin({
      productId: 1,
      standardPrice: 500,
      sale: { avgUnitPrice: 683.3333333333334, numQty: 30, total: 20500, saleExpected: 22500 },
      purchase: { avgUnitPrice: 342.85714285714283, numQty: 14, total: 4800, saleExpected: null },
    });
    expect(values.turnover).toBe(20500);
    expect(values.salesGap).toBe(2000);
    expect(values.totalCost).toBe(4800);
    expect(values.normalCost).toBe(7000);
    expect(values.purchaseGap).toBe(2200);
    expect(values.totalMargin).toBe(15700);
    expect(values.expectedMargin).toBe(15500);
    expect(values.totalMarginRate).toBeCloseTo((15700 * 100) / 20500, 10);
    expect(values.expectedMarginRate).toBeCloseTo((15500 * 100) / 22500, 10);
  });

  test('negative quantities and prices keep the sum sign (test_product_margin_negative_price_in_move_lines)', () => {
    const values = computeProductMargin({
      productId: 1,
      standardPrice: 1000,
      sale: { avgUnitPrice: 1000, numQty: 1, total: 1000, saleExpected: 1000 },
      purchase: { avgUnitPrice: 250, numQty: 1, total: 250, saleExpected: null },
    });
    expect(values.totalMargin).toBe(750);
    expect(values.expectedMargin).toBe(0);
    expect(values.expectedMarginRate).toBe(0);
  });

  test('no invoice rows leaves every value at zero', () => {
    const values = computeProductMargin({
      productId: 1,
      standardPrice: 10,
      sale: null,
      purchase: null,
    });
    expect(values.turnover).toBe(0);
    expect(values.totalMarginRate).toBe(0);
    expect(values.expectedMarginRate).toBe(0);
  });

  test('-0.0 is falsy and becomes +0.0, like Python', () => {
    const values = computeProductMargin({
      productId: 1,
      standardPrice: 1,
      sale: { avgUnitPrice: -0, numQty: -0, total: -0, saleExpected: -0 },
      purchase: null,
    });
    expect(Object.is(values.saleAvgPrice, 0)).toBe(true);
    expect(Object.is(values.totalMarginRate, 0)).toBe(true);
  });

  test('NaN is truthy, like Python', () => {
    const values = computeProductMargin({
      productId: 1,
      standardPrice: 1,
      sale: { avgUnitPrice: NaN, numQty: 1, total: NaN, saleExpected: 1 },
      purchase: null,
    });
    expect(Number.isNaN(values.saleAvgPrice)).toBe(true);
    expect(Number.isNaN(values.turnover)).toBe(true);
  });
});

describe('special sum aggregates', () => {
  test('the aggregate set matches _SPECIAL_SUM_AGGREGATES (product_product.py:51-55)', () => {
    expect(isSpecialSumAggregate('total_margin:sum')).toBe(true);
    expect(isSpecialSumAggregate('expected_margin_rate:sum')).toBe(true);
    expect(isSpecialSumAggregate('total_margin')).toBe(false);
    expect(isSpecialSumAggregate('id:sum')).toBe(false);
  });

  test('sum uses CPython 3.12 compensated sum (test_product_margin_read_grouping_sets totals)', () => {
    expect(
      sumSpecialAggregate('total_margin', [
        { total_margin: 15700 },
        { total_margin: 31400 },
        { total_margin: 47100 },
      ]),
    ).toBe(94200);
    expect(
      sumSpecialAggregate('turnover', [{ turnover: 1e16 }, { turnover: 1.0 }, { turnover: -1e16 }]),
    ).toBe(1);
  });

  test('an empty group sums to the int 0', () => {
    expect(sumSpecialAggregate('turnover', [])).toBe(0);
  });

  test('special aggregates are inserted at their spec index (product_product.py:82-89)', () => {
    expect(
      insertSpecialAggregates(
        ['categ_id', 'total_margin:sum', 'expected_margin:sum'],
        ['Portable'],
        (fieldName) => (fieldName === 'total_margin' ? [15700] : [15500]),
      ),
    ).toEqual(['Portable', 15700, 15500]);
    expect(
      insertSpecialAggregates(['categ_id', 'id:count', 'total_margin:sum'], ['Portable', 2], () => [
        15700,
      ]),
    ).toEqual(['Portable', 2, 15700]);
  });
});
