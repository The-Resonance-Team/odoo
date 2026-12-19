import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeIsProduced,
  computeQtyReady,
  computeQtyToProduce,
  type QtyReadyInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workorder.py:219-239,
// 318-322 and 1126-1132.

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

function readyInput(overrides: Partial<QtyReadyInput> = {}): QtyReadyInput {
  return {
    state: 'ready',
    qtyRemaining: 10,
    qtyProduced: 0,
    qtyReportedFromPreviousWo: 0,
    blockedByWorkorders: [],
    ...overrides,
  };
}

describe('computeQtyReady (_compute_qty_ready mrp_workorder.py:219-239)', () => {
  test('done and cancelled workorders have no ready quantity', () => {
    expect(computeQtyReady(readyInput({ state: 'done' }))).toBe(0);
    expect(computeQtyReady(readyInput({ state: 'cancel' }))).toBe(0);
  });

  test('without blockers the remaining quantity is ready', () => {
    expect(computeQtyReady(readyInput({ qtyRemaining: 7 }))).toBe(7);
  });

  test('only cancelled blockers leave the remaining quantity ready', () => {
    expect(
      computeQtyReady(
        readyInput({
          qtyRemaining: 7,
          blockedByWorkorders: [{ state: 'cancel', qtyProduced: 0, qtyReportedFromPreviousWo: 0 }],
        }),
      ),
    ).toBe(7);
  });

  test('a pending blocker caps ready at its produced plus carried quantity', () => {
    // 10 + 2 = 12 capped by 5 + 1 = 6, minus own produced 2 and carried 1 -> 3.
    expect(
      computeQtyReady(
        readyInput({
          qtyProduced: 2,
          qtyReportedFromPreviousWo: 1,
          blockedByWorkorders: [{ state: 'ready', qtyProduced: 5, qtyReportedFromPreviousWo: 1 }],
        }),
      ),
    ).toBe(3);
  });

  test('the smallest non-cancelled blocker wins', () => {
    // min(10, 8 + 0, 4 + 2) = 6.
    expect(
      computeQtyReady(
        readyInput({
          blockedByWorkorders: [
            { state: 'ready', qtyProduced: 8, qtyReportedFromPreviousWo: 0 },
            { state: 'progress', qtyProduced: 4, qtyReportedFromPreviousWo: 2 },
          ],
        }),
      ),
    ).toBe(6);
  });

  test('cancelled blockers are ignored in the cap', () => {
    expect(
      computeQtyReady(
        readyInput({
          qtyProduced: 2,
          qtyReportedFromPreviousWo: 1,
          blockedByWorkorders: [
            { state: 'cancel', qtyProduced: 0, qtyReportedFromPreviousWo: 0 },
            { state: 'ready', qtyProduced: 5, qtyReportedFromPreviousWo: 1 },
          ],
        }),
      ),
    ).toBe(3);
  });

  test('the result can be negative', () => {
    // min(1 + 5, 2) = 2, minus 5 produced -> -3.
    expect(
      computeQtyReady(
        readyInput({
          qtyRemaining: 1,
          qtyProduced: 5,
          blockedByWorkorders: [{ state: 'ready', qtyProduced: 2, qtyReportedFromPreviousWo: 0 }],
        }),
      ),
    ).toBe(-3);
  });
});

describe('computeIsProduced (_compute_is_produced mrp_workorder.py:318-322)', () => {
  test('without a production unit Odoo leaves the default false', () => {
    expect(computeIsProduced({ qtyProduced: 5, qtyProduction: 1, unit: null, digits: 2 })).toBe(
      false,
    );
  });

  test('the produced quantity is compared in the production unit', () => {
    expect(computeIsProduced({ qtyProduced: 1, qtyProduction: 1, unit, digits: 2 })).toBe(true);
    expect(computeIsProduced({ qtyProduced: 2, qtyProduction: 1, unit, digits: 2 })).toBe(true);
    expect(computeIsProduced({ qtyProduced: 0.9, qtyProduction: 1, unit, digits: 2 })).toBe(false);
  });

  test('the comparison uses the Product Unit precision', () => {
    // 0.996 rounds to 1.00 at 2 digits, but stays below 1 at 3 digits.
    expect(computeIsProduced({ qtyProduced: 0.996, qtyProduction: 1, unit, digits: 2 })).toBe(true);
    expect(computeIsProduced({ qtyProduced: 0.996, qtyProduction: 1, unit, digits: 3 })).toBe(
      false,
    );
  });
});

describe('computeQtyToProduce (_compute_qty_to_produce mrp_workorder.py:1126-1132)', () => {
  test('a cancelled workorder produces nothing', () => {
    expect(
      computeQtyToProduce({ state: 'cancel', qtyProduction: 10, qtyReportedFromPreviousWo: 1 }),
    ).toBe(0);
  });

  test('the carried quantity is removed from the production quantity', () => {
    expect(
      computeQtyToProduce({ state: 'ready', qtyProduction: 10, qtyReportedFromPreviousWo: 3 }),
    ).toBe(7);
  });

  test('the result is never negative', () => {
    expect(
      computeQtyToProduce({ state: 'ready', qtyProduction: 2, qtyReportedFromPreviousWo: 5 }),
    ).toBe(0);
  });
});
