// Odoo 20 source: odoo-old/addons/pos_sale_margin/report/sale_report.py:9-16.
// The SQL aggregate is ported as a pure sum over grouped POS lines.
import { describe, expect, test } from 'bun:test';

import { computePosReportMargin, selectPosMarginValue } from '../index';

describe('computePosReportMargin (_fill_pos_fields margin expression, :12-14)', () => {
  test('sums price_subtotal minus total_cost converted by currency_rate', () => {
    expect(
      computePosReportMargin({
        lines: [
          { priceSubtotal: 100, totalCost: 40 },
          { priceSubtotal: 50, totalCost: 10 },
        ],
        currencyRate: 2,
      }),
    ).toBe(125);
  });

  test('null currency_rate uses rate 1 (CASE COALESCE ... WHEN 0 THEN 1.0)', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 100, totalCost: 40 }],
        currencyRate: null,
      }),
    ).toBe(60);
  });

  test('zero currency_rate uses rate 1', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 100, totalCost: 40 }],
        currencyRate: 0,
      }),
    ).toBe(60);
  });

  test('undefined currency_rate uses rate 1', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 100, totalCost: 40 }],
      }),
    ).toBe(60);
  });

  test('null total_cost is treated as zero (COALESCE)', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 100, totalCost: null }],
        currencyRate: 2,
      }),
    ).toBe(100);
  });

  test('missing total_cost is treated as zero', () => {
    expect(computePosReportMargin({ lines: [{ priceSubtotal: 80 }], currencyRate: 1 })).toBe(80);
  });

  test('empty lines produce a zero margin', () => {
    expect(computePosReportMargin({ lines: [], currencyRate: 3 })).toBe(0);
  });

  test('negative margin is preserved (cost exceeds revenue)', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 30, totalCost: 100 }],
        currencyRate: 1,
      }),
    ).toBe(-70);
  });

  test('fractional currency rates divide cost as in SQL', () => {
    expect(
      computePosReportMargin({
        lines: [{ priceSubtotal: 200, totalCost: 50 }],
        currencyRate: 0.5,
      }),
    ).toBeCloseTo(100);
  });
});

describe('selectPosMarginValue (_fill_pos_fields field gate, :10-16)', () => {
  test('returns NULL when margin is not requested', () => {
    expect(
      selectPosMarginValue({
        marginRequested: false,
        lines: [{ priceSubtotal: 100, totalCost: 40 }],
        currencyRate: 1,
      }),
    ).toBeNull();
  });

  test('returns the computed margin when margin is requested', () => {
    expect(
      selectPosMarginValue({
        marginRequested: true,
        lines: [{ priceSubtotal: 100, totalCost: 40 }],
        currencyRate: 2,
      }),
    ).toBe(80);
  });

  test('returns computed margin even when it is zero', () => {
    expect(selectPosMarginValue({ marginRequested: true, lines: [], currencyRate: 1 })).toBe(0);
  });
});
