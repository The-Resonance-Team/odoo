// Odoo 20 source: odoo-old/addons/pos_sale_stock/report/sale_report.py.
// Odoo case: test_warehouse (test_pos_sale_report.py:31) asserts the PoS
// warehouse on the report row; the SQL query itself is the caller's.
import { describe, expect, test } from 'bun:test';

import {
  appendPosReportGroupby,
  computeCaseValueOrOne,
  computeUntaxedDeliveredAmount,
} from '../index';

describe('computeCaseValueOrOne (_case_value_or_one, sale.report)', () => {
  test('a missing value is one', () => {
    expect(computeCaseValueOrOne(null)).toBe(1);
  });

  test('a set value is kept, including zero', () => {
    expect(computeCaseValueOrOne(0)).toBe(0);
    expect(computeCaseValueOrOne(2)).toBe(2);
  });
});

describe('computeUntaxedDeliveredAmount (_select_pos_dict, sale_report.py:8-16)', () => {
  const base = {
    hasAccountMove: true,
    summedAmount: 100,
    minOrderRate: 2,
    consolidationRate: 1.5,
  };

  test('without an account move the amount is zero', () => {
    expect(computeUntaxedDeliveredAmount({ ...base, hasAccountMove: false })).toBe(0);
  });

  test('the sum is divided by the order rate and multiplied by the consolidation rate', () => {
    expect(computeUntaxedDeliveredAmount(base)).toBe(75);
  });

  test('a zero order rate is a division by zero', () => {
    expect(() => computeUntaxedDeliveredAmount({ ...base, minOrderRate: 0 })).toThrow();
  });
});

describe('appendPosReportGroupby (_groupby_pos_list, sale_report.py:18-19)', () => {
  test('the picking type id is appended after the dependency columns', () => {
    expect(appendPosReportGroupby([1n, 2n], 7n)).toEqual([1n, 2n, 7n]);
  });

  test('the input list is not mutated', () => {
    const groupby = [1n];
    appendPosReportGroupby(groupby, 2n);
    expect(groupby).toEqual([1n]);
  });
});
