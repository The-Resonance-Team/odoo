import { describe, expect, test } from 'bun:test';

import { computeCapacityUomId, getCapacity, isCapacityNonNegative } from '../index';
import type { GetCapacityInput, UnitOfMeasure, WorkcenterCapacityFields } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workcenter.py:437-447,647-660.

const uom = (id: bigint, factor = 1): UnitOfMeasure => ({ id, factor });

const capacity = (overrides: Partial<WorkcenterCapacityFields> = {}): WorkcenterCapacityFields => ({
  productId: null,
  uomId: 1n,
  capacity: 2,
  timeStart: 10,
  timeStop: 5,
  ...overrides,
});

const input = (overrides: Partial<GetCapacityInput> = {}): GetCapacityInput => ({
  capacities: [capacity()],
  productId: 50n,
  productUomId: 1n,
  unit: uom(1n),
  uoms: new Map([[1n, uom(1n)]]),
  defaultCapacity: 4,
  workcenterTimeStart: 10,
  workcenterTimeStop: 5,
  productUnitDigits: 2,
  ...overrides,
});

describe('getCapacity', () => {
  // _get_capacity, mrp_workcenter.py:437-447.
  test('a capacity line for the unit gives its capacity and its own times', () => {
    // test_bom.py:172: workcenter_1 has capacity 2, setup 10, cleanup 5.
    expect(getCapacity(input())).toEqual({ capacity: 2, timeStart: 10, timeStop: 5 });
  });

  test('without a capacity line the workcenter defaults apply', () => {
    expect(getCapacity(input({ capacities: [] }))).toEqual({
      capacity: 4,
      timeStart: 10,
      timeStop: 5,
    });
  });

  test('the product-specific line is more specific than the unit line', () => {
    const result = getCapacity(
      input({
        capacities: [
          capacity({ productId: null, uomId: 1n, capacity: 6, timeStart: 2, timeStop: 3 }),
          capacity({ productId: 50n, uomId: 1n, capacity: 7, timeStart: 4, timeStop: 5 }),
        ],
      }),
    );
    expect(result).toEqual({ capacity: 7, timeStart: 4, timeStop: 5 });
  });

  test('ties keep the input order', () => {
    const result = getCapacity(
      input({
        capacities: [capacity({ capacity: 2 }), capacity({ capacity: 9 })],
      }),
    );
    expect(result.capacity).toBe(2);
  });

  test('the capacity is converted into the requested unit', () => {
    const result = getCapacity(
      input({
        capacities: [capacity({ uomId: 2n, capacity: 1.5 })],
        productUomId: 2n,
        uoms: new Map([
          [1n, uom(1n)],
          [2n, uom(2n, 2)],
        ]),
      }),
    );
    expect(result.capacity).toBe(3);
  });

  test('a zero capacity falls back to the default but keeps the line times', () => {
    const result = getCapacity(
      input({ capacities: [capacity({ capacity: 0, timeStart: 4, timeStop: 5 })] }),
    );
    expect(result).toEqual({ capacity: 4, timeStart: 4, timeStop: 5 });
  });

  test('a non-matching line is ignored', () => {
    const result = getCapacity(
      input({
        capacities: [capacity({ productId: 99n, uomId: 2n, capacity: 8 })],
        uoms: new Map([[2n, uom(2n)]]),
      }),
    );
    expect(result).toEqual({ capacity: 4, timeStart: 10, timeStop: 5 });
  });

  test('a missing unit record for a conversion is an error', () => {
    expect(() =>
      getCapacity(input({ capacities: [capacity({ uomId: 2n })], productUomId: 2n })),
    ).toThrow('Missing uom.uom record 2');
  });
});

describe('capacity constraints', () => {
  // _positive_capacity, mrp_workcenter.py:647-650.
  test('capacity is non-negative', () => {
    expect(isCapacityNonNegative(0)).toBe(true);
    expect(isCapacityNonNegative(1)).toBe(true);
    expect(isCapacityNonNegative(-1)).toBe(false);
  });

  // _compute_uom_id, mrp_workcenter.py:656-660.
  test('the product unit wins over the default unit', () => {
    expect(computeCapacityUomId(5n, 1n)).toBe(5n);
    expect(computeCapacityUomId(null, 1n)).toBe(1n);
  });
});
