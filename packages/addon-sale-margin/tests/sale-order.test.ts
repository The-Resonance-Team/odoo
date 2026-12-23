// Odoo 20 source: odoo-old/addons/sale_margin/models/sale_order.py and
// odoo-old/addons/sale_margin/tests/test_sale_margin.py.
import { describe, expect, test } from 'bun:test';

import {
  appendMarginExtraTotalField,
  computeOrderMargin,
  formatPythonFixed0,
  marginTotalFieldLabel,
  SALE_ORDER_MARGIN_FIELDS,
} from '../index';

describe('computeOrderMargin (_compute_margin)', () => {
  test('test_sale_margin: one line of 3000 over 10000 is 30%', () => {
    expect(computeOrderMargin([3000], 10000)).toEqual({ margin: 3000, marginPercent: 0.3 });
  });

  test('test_negative_margin: -120 over -80 is 150%', () => {
    expect(computeOrderMargin([-20, -100], -80)).toEqual({ margin: -120, marginPercent: 1.5 });
  });

  test('test_margin_considering_product_qty: 150 - 50 over 250 is 40%', () => {
    expect(computeOrderMargin([150, -50], 250)).toEqual({ margin: 100, marginPercent: 0.4 });
  });

  test('test_margin_no_cost: 70 over 70 is 100%', () => {
    expect(computeOrderMargin([70], 70)).toEqual({ margin: 70, marginPercent: 1 });
  });

  test('a zero untaxed amount gives a zero percentage (Python and returns 0.0)', () => {
    expect(computeOrderMargin([10], 0)).toEqual({ margin: 10, marginPercent: 0 });
  });

  test('the sum is CPython 3.12 compensated sum', () => {
    expect(computeOrderMargin([1e16, 1, -1e16], 10).margin).toBe(1);
  });

  test('the field list is the fields the addon adds', () => {
    expect([...SALE_ORDER_MARGIN_FIELDS]).toEqual(['margin', 'margin_percent']);
  });
});

describe('formatPythonFixed0', () => {
  test('rounds like C printf %.0f: half to even', () => {
    expect(formatPythonFixed0(35)).toBe('35');
    expect(formatPythonFixed0(33.333)).toBe('33');
    expect(formatPythonFixed0(0.5)).toBe('0');
    expect(formatPythonFixed0(1.5)).toBe('2');
    expect(formatPythonFixed0(2.5)).toBe('2');
    expect(formatPythonFixed0(12.5)).toBe('12');
    expect(formatPythonFixed0(13.5)).toBe('14');
  });

  test('keeps a negative zero and spells nan and inf like Python', () => {
    expect(formatPythonFixed0(-0.4)).toBe('-0');
    expect(formatPythonFixed0(-0)).toBe('-0');
    expect(formatPythonFixed0(Number.NaN)).toBe('nan');
    expect(formatPythonFixed0(Number.POSITIVE_INFINITY)).toBe('inf');
    expect(formatPythonFixed0(Number.NEGATIVE_INFINITY)).toBe('-inf');
  });
});

describe('appendMarginExtraTotalField (_compute_extra_total_fields)', () => {
  const groups = () => [
    { sequence: 1, name: 'basic', lines: [] },
    { name: 'other', lines: [] },
  ];

  test('the basic group gets the margin line, others do not', () => {
    expect(appendMarginExtraTotalField(groups(), 100, 0.5)).toEqual([
      {
        sequence: 1,
        name: 'basic',
        lines: [{ label: 'Margin (50%)', value: 100 }],
      },
      { name: 'other', lines: [] },
    ]);
  });

  test('a zero margin leaves the groups alone; NaN is not zero', () => {
    expect(appendMarginExtraTotalField(groups(), 0, 0.5)).toEqual(groups());
    expect(appendMarginExtraTotalField(groups(), Number.NaN, 0.5)[0]!.lines).toHaveLength(1);
  });

  test('the label truncates the percentage like the translated format string', () => {
    expect(marginTotalFieldLabel(0.35)).toBe('Margin (35%)');
    expect(marginTotalFieldLabel(1 / 3)).toBe('Margin (33%)');
    expect(marginTotalFieldLabel(0.125)).toBe('Margin (12%)');
  });
});
