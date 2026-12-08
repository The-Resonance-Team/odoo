import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { getWorkcenterCapacity, type WorkcenterCapacityRule } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workcenter.py:437-447.
// Odoo case: mrp/tests/test_order.py test_workcenter_specific_capacities.
// uom_data.xml reference units: Units (factor 1), Dozens (12), Pack of 6 (6).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };
const pack6: UnitOfMeasure = { id: 3n, factor: 6, relativeFactor: 6 };

const base = {
  productId: 4n,
  productUom: unit,
  unit,
  digits: 2,
  timeStart: 10,
  timeStop: 20,
} as const;

function rule(overrides: Partial<WorkcenterCapacityRule>): WorkcenterCapacityRule {
  return { productId: null, uom: unit, capacity: 1, timeStart: 0, timeStop: 0, ...overrides };
}

describe('getWorkcenterCapacity (mrp_workcenter.py:437-447)', () => {
  test('without capacity lines the workcenter times and default capacity are used', () => {
    expect(getWorkcenterCapacity({ ...base, rules: [] })).toEqual({
      capacity: 1,
      setup: 10,
      cleanup: 20,
    });
  });

  test('the product-specific line wins over a generic line on the product unit', () => {
    // test_workcenter_specific_capacities: product_5 gets the generic line
    // (10/20), product_4 the specific one (5/10).
    const rules = [
      rule({ productId: null, uom: unit, timeStart: 10, timeStop: 20 }),
      rule({ productId: 4n, uom: unit, timeStart: 5, timeStop: 10 }),
    ];
    expect(getWorkcenterCapacity({ ...base, rules })).toEqual({
      capacity: 1,
      setup: 5,
      cleanup: 10,
    });
    expect(getWorkcenterCapacity({ ...base, productId: 5n, rules })).toEqual({
      capacity: 1,
      setup: 10,
      cleanup: 20,
    });
  });

  test('a generic line on the workorder unit is preferred over one on the product unit', () => {
    const rules = [
      rule({ productId: null, uom: unit, timeStart: 1, timeStop: 2 }),
      rule({ productId: null, uom: pack6, timeStart: 3, timeStop: 4 }),
    ];
    expect(getWorkcenterCapacity({ ...base, unit: pack6, rules })).toEqual({
      capacity: 1,
      setup: 3,
      cleanup: 4,
    });
  });

  test('the line capacity is converted to the workorder unit, rounded UP', () => {
    // A line on the product unit (dozen) converts to the workorder unit: 2 dozen is 24 units.
    const rules = [rule({ productId: 4n, uom: dozen, capacity: 2 })];
    expect(getWorkcenterCapacity({ ...base, productUom: dozen, rules }).capacity).toBe(24);
    // 1 unit / 12 = 0.0833..., UP at 2 digits is 0.09 (HALF-UP would be 0.08).
    const fractional = [rule({ productId: 4n, uom: unit, capacity: 1 })];
    expect(getWorkcenterCapacity({ ...base, unit: dozen, rules: fractional }).capacity).toBe(0.09);
  });

  test('a zero capacity falls back to the default capacity but keeps the line times', () => {
    const rules = [rule({ productId: 4n, uom: unit, capacity: 0, timeStart: 7, timeStop: 8 })];
    expect(getWorkcenterCapacity({ ...base, rules })).toEqual({
      capacity: 1,
      setup: 7,
      cleanup: 8,
    });
    expect(getWorkcenterCapacity({ ...base, rules, defaultCapacity: 6 }).capacity).toBe(6);
  });

  test('a capacity below one at 0 digits is zero and falls back', () => {
    // float_is_zero(capacity, precision_digits=0) has an epsilon of 1.
    const rules = [rule({ productId: 4n, uom: unit, capacity: 0.4, timeStart: 2, timeStop: 3 })];
    expect(getWorkcenterCapacity({ ...base, rules })).toEqual({
      capacity: 1,
      setup: 2,
      cleanup: 3,
    });
  });

  test('ties keep the capacity_ids order', () => {
    // Equal sort keys keep the input order (Python's stable sort), so the
    // first line's capacity wins.
    const rules = [rule({ capacity: 2 }), rule({ capacity: 9 })];
    expect(getWorkcenterCapacity({ ...base, rules }).capacity).toBe(2);
  });

  test('a line matching neither the product nor the unit is ignored', () => {
    const rules = [rule({ productId: 99n, uom: dozen, capacity: 8 })];
    expect(getWorkcenterCapacity({ ...base, rules })).toEqual({
      capacity: 1,
      setup: 10,
      cleanup: 20,
    });
  });

  test('only the first sorted line is considered; a non-matching one falls back', () => {
    // Both lines have the same sort key, so capacity_ids order decides: the
    // first one fails the product/unit membership check and no second is tried.
    const rules = [
      rule({ productId: 99n, uom: dozen, timeStart: 5, timeStop: 6 }),
      rule({ productId: null, uom: dozen, timeStart: 7, timeStop: 8 }),
    ];
    expect(getWorkcenterCapacity({ ...base, rules })).toEqual({
      capacity: 1,
      setup: 10,
      cleanup: 20,
    });
  });
});
