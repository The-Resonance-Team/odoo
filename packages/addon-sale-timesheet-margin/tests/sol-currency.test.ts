import { describe, expect, test } from 'bun:test';

import { convertToSolCurrency } from '../index';

import type { SolCurrencyInput } from '../index';
import type { RateRow } from '@odoo/pkg-currency';

// Odoo 20 source: sale.order.line._convert_to_sol_currency
// (odoo-old/addons/sale/models/sale_order_line.py:2224-2245), called from
// sale_timesheet_margin/models/sale_order_line.py:42-43.

const rows: readonly RateRow[] = [
  { currency: 1n, company: null, day: '2026-01-01', rate: 1 },
  { currency: 2n, company: null, day: '2026-01-01', rate: 2 },
  { currency: 3n, company: null, day: '2026-01-01', rate: 4 },
  { currency: 5n, company: null, day: '2026-01-01', rate: 3 },
];

function input(overrides: Partial<SolCurrencyInput> = {}): SolCurrencyInput {
  return {
    amount: 10,
    fromCurrencyId: 2n,
    lineCurrencyId: 1n,
    orderCurrencyId: 1n,
    rateRows: rows,
    rootCompanyId: 1n,
    orderDate: '2026-02-01',
    ...overrides,
  };
}

describe('convertToSolCurrency', () => {
  test('converts the cost currency to the line currency without rounding', () => {
    expect(convertToSolCurrency(input())).toBe(5);
  });

  test('the line currency wins over the order currency when both are set', () => {
    expect(convertToSolCurrency(input({ lineCurrencyId: 3n, orderCurrencyId: 1n }))).toBe(20);
  });

  test('falls back to the order currency when the line has none', () => {
    expect(convertToSolCurrency(input({ lineCurrencyId: null, orderCurrencyId: 3n }))).toBe(20);
  });

  test('a missing source or target currency keeps the amount unchanged', () => {
    expect(convertToSolCurrency(input({ fromCurrencyId: null }))).toBe(10);
    expect(convertToSolCurrency(input({ lineCurrencyId: null, orderCurrencyId: null }))).toBe(10);
  });

  test('the same source and target currency keeps the amount unchanged', () => {
    expect(convertToSolCurrency(input({ fromCurrencyId: 1n, lineCurrencyId: 1n }))).toBe(10);
  });

  test('the conversion is unrounded, as _convert(..., round=False)', () => {
    const converted = convertToSolCurrency(
      input({ amount: 1, fromCurrencyId: 5n, lineCurrencyId: 1n }),
    );
    expect(converted).toBeCloseTo(1 / 3, 12);
  });

  test('the order date selects the rate row on or before it', () => {
    const dated: readonly RateRow[] = [
      { currency: 1n, company: null, day: '2026-01-01', rate: 1 },
      { currency: 2n, company: null, day: '2026-01-01', rate: 2 },
      { currency: 2n, company: null, day: '2026-03-01', rate: 4 },
    ];
    expect(convertToSolCurrency(input({ rateRows: dated, orderDate: '2026-02-01' }))).toBe(5);
    expect(convertToSolCurrency(input({ rateRows: dated, orderDate: '2026-04-01' }))).toBe(2.5);
  });

  test('a zero amount stays zero even without rate rows', () => {
    expect(convertToSolCurrency(input({ amount: 0, rateRows: [], orderDate: '2026-02-01' }))).toBe(
      0,
    );
  });
});
