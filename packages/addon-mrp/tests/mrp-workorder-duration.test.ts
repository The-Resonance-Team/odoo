import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeDuration,
  computeDurationExpected,
  computeProgress,
  computeRemainingTime,
  type DurationExpectedInput,
  type WorkcenterRef,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workorder.py:325-328,
// 896-916, 331-338, 295-300 and 408-415.

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

function workcenter(overrides: Partial<WorkcenterRef> = {}): WorkcenterRef {
  return { timeEfficiency: 100, timeStart: 0, timeStop: 0, capacityRules: [], ...overrides };
}

function durationExpectedInput(
  overrides: Partial<DurationExpectedInput> = {},
): DurationExpectedInput {
  return {
    state: 'ready',
    durationExpected: 0,
    workcenter: workcenter(),
    productId: 4n,
    productUom: unit,
    unit,
    digits: 2,
    bomProductQty: 1,
    qtyToProduce: 1,
    operationTimeCycle: null,
    ...overrides,
  };
}

describe('computeDurationExpected (_compute_duration_expected :325-328, _get_duration_expected :896-916)', () => {
  test('done and cancelled workorders keep the stored duration', () => {
    expect(
      computeDurationExpected(durationExpectedInput({ state: 'done', durationExpected: 123 })),
    ).toBe(123);
    expect(
      computeDurationExpected(durationExpectedInput({ state: 'cancel', durationExpected: 45 })),
    ).toBe(45);
  });

  test('without a workcenter the stored duration is returned', () => {
    expect(
      computeDurationExpected(durationExpectedInput({ workcenter: null, durationExpected: 77 })),
    ).toBe(77);
  });

  test('without an operation the ratio scales the duration around setup and cleanup', () => {
    // setup 10 + cleanup 20 + (60 - 30) * ratio
    expect(
      computeDurationExpected(
        durationExpectedInput({
          durationExpected: 60,
          workcenter: workcenter({ timeStart: 10, timeStop: 20 }),
          ratio: 2,
        }),
      ),
    ).toBe(90);
  });

  test('without an operation the working duration is clamped at zero', () => {
    // (10 - 10 - 20) is negative, so only setup + cleanup remain.
    expect(
      computeDurationExpected(
        durationExpectedInput({
          durationExpected: 10,
          workcenter: workcenter({ timeStart: 10, timeStop: 20 }),
        }),
      ),
    ).toBe(30);
  });

  test('without an operation the efficiency cancels out at ratio 1', () => {
    // (100 - 30) * 200 / 100 = 140; 30 + 140 * 100 / 200 = 100.
    expect(
      computeDurationExpected(
        durationExpectedInput({
          durationExpected: 100,
          workcenter: workcenter({ timeStart: 10, timeStop: 20, timeEfficiency: 200 }),
        }),
      ),
    ).toBe(100);
  });

  test('a zero efficiency is a division by zero', () => {
    expect(() =>
      computeDurationExpected(
        durationExpectedInput({ workcenter: workcenter({ timeEfficiency: 0 }) }),
      ),
    ).toThrow('float division by zero');
  });

  test('the capacity gives the cycle count, rounded UP', () => {
    // Odoo case: mrp/tests/test_order.py test_capacity_duration_expected.
    // capacity 2, time_cycle 10: 1 -> 10, 2 -> 10, 3 -> 20, 4 -> 20, 5 -> 30.
    const input = durationExpectedInput({
      workcenter: workcenter({
        capacityRules: [{ productId: 4n, uom: unit, capacity: 2, timeStart: 0, timeStop: 0 }],
      }),
      operationTimeCycle: 10,
    });
    expect(
      [1, 2, 3, 4, 5].map((qty) => computeDurationExpected({ ...input, qtyToProduce: qty })),
    ).toEqual([10, 10, 20, 20, 30]);
  });

  test('the capacity line supplies setup and cleanup', () => {
    // Odoo case: test_order.py test_workcenter_specific_capacities: the generic
    // line has 10/20, the product-specific one 5/10.
    const rules = [
      { productId: null, uom: unit, capacity: 1, timeStart: 10, timeStop: 20 },
      { productId: 4n, uom: unit, capacity: 1, timeStart: 5, timeStop: 10 },
    ];
    const input = durationExpectedInput({ workcenter: workcenter({ capacityRules: rules }) });
    expect(computeDurationExpected({ ...input, productId: 5n })).toBe(30);
    expect(computeDurationExpected(input)).toBe(15);
  });

  test('an alternative workcenter re-applies the per-cycle working duration', () => {
    // self: capacity 2, efficiency 100, duration 10, qty 4 -> 2 cycles, 5 per cycle.
    // alternative: capacity 4 (1 cycle), setup 1, cleanup 2, efficiency 50
    // -> 1 + 2 + 1 * 5 * 100 / 50 = 13.
    expect(
      computeDurationExpected(
        durationExpectedInput({
          workcenter: workcenter({
            capacityRules: [{ productId: 4n, uom: unit, capacity: 2, timeStart: 0, timeStop: 0 }],
          }),
          durationExpected: 10,
          qtyToProduce: 4,
          operationTimeCycle: 10,
          alternativeWorkcenter: workcenter({
            timeEfficiency: 50,
            timeStart: 1,
            timeStop: 2,
            capacityRules: [{ productId: 4n, uom: unit, capacity: 4, timeStart: 1, timeStop: 2 }],
          }),
        }),
      ),
    ).toBe(13);
  });

  test('the ratio scales the cycle duration', () => {
    const input = durationExpectedInput({
      workcenter: workcenter({
        capacityRules: [{ productId: 4n, uom: unit, capacity: 2, timeStart: 0, timeStop: 0 }],
      }),
      operationTimeCycle: 10,
      qtyToProduce: 5,
    });
    expect(computeDurationExpected(input)).toBe(30);
    expect(computeDurationExpected({ ...input, ratio: 0.5 })).toBe(15);
  });
});

describe('computeDuration (_compute_duration :331-338)', () => {
  test('the unit duration is the real duration per produced unit', () => {
    expect(computeDuration({ duration: 25, qtyProduced: 4, durationExpected: 20 })).toEqual({
      duration: 25,
      durationUnit: 6.25,
      durationPercent: -25,
    });
  });

  test('at least one unit is used for the unit duration', () => {
    expect(computeDuration({ duration: 25, qtyProduced: 0, durationExpected: 0 })).toEqual({
      duration: 25,
      durationUnit: 25,
      durationPercent: 0,
    });
  });

  test('the percent is truncated toward zero like an Integer field', () => {
    // 100 * (30 - 25) / 30 = 16.66...
    expect(
      computeDuration({ duration: 25, qtyProduced: 1, durationExpected: 30 }).durationPercent,
    ).toBe(16);
    // 100 * (20 - 25) / 20 = -25 exactly
    expect(
      computeDuration({ duration: 25, qtyProduced: 1, durationExpected: 20 }).durationPercent,
    ).toBe(-25);
  });

  test('the percent is clamped to the int32 range', () => {
    expect(
      computeDuration({ duration: -3e9, qtyProduced: 1, durationExpected: 1 }).durationPercent,
    ).toBe(2147483647);
    expect(
      computeDuration({ duration: 3e9, qtyProduced: 1, durationExpected: 1 }).durationPercent,
    ).toBe(-2147483648);
  });

  test('the unit duration uses Python round, exact ties to even', () => {
    // round(2.675, 2) is 2.67: the double is 2.67499... (Math.round would give 2.68).
    expect(
      computeDuration({ duration: 2.675, qtyProduced: 1, durationExpected: 0 }).durationUnit,
    ).toBe(2.67);
    // An exact tie rounds to even: 0.125 -> 0.12.
    expect(
      computeDuration({ duration: 0.125, qtyProduced: 1, durationExpected: 0 }).durationUnit,
    ).toBe(0.12);
  });
});

describe('computeRemainingTime (_compute_remaining_time :295-300)', () => {
  test('done and cancelled workorders have no remaining time', () => {
    expect(computeRemainingTime({ state: 'done', durationExpected: 40, duration: 10 })).toBe(0);
    expect(computeRemainingTime({ state: 'cancel', durationExpected: 40, duration: 10 })).toBe(0);
  });

  test('otherwise it is the expected minus the real duration, possibly negative', () => {
    expect(computeRemainingTime({ state: 'ready', durationExpected: 40, duration: 10 })).toBe(30);
    expect(computeRemainingTime({ state: 'progress', durationExpected: 10, duration: 40 })).toBe(
      -30,
    );
  });
});

describe('computeProgress (_compute_progress :408-415)', () => {
  test('a done workorder is at 100', () => {
    expect(computeProgress({ state: 'done', duration: 3, durationExpected: 10 })).toBe(100);
  });

  test('otherwise it is the duration over the expected one, or 0 without expected', () => {
    expect(computeProgress({ state: 'progress', duration: 10, durationExpected: 40 })).toBe(25);
    expect(computeProgress({ state: 'progress', duration: 10, durationExpected: 0 })).toBe(0);
  });
});
