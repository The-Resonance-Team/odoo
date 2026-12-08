import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { classifyReservedQuantity, computeAssignDecision } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_move.py.
// uom_data.xml reference units: Units (factor 1), Dozens (12).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

describe('computeAssignDecision (stock_move.py:2141-2278)', () => {
  const base = {
    state: 'confirmed',
    productUomQty: 10,
    reservedAvailability: 0,
    moveUom: unit,
    productUom: unit,
    digits: 2,
  };

  test('only confirmed, waiting and partially available unpicked moves are assigned', () => {
    // moves_to_assign filter (:2158-2161).
    expect(computeAssignDecision({ ...base, state: 'assigned' })).toEqual({
      kind: 'skip',
      reason: 'state',
    });
    expect(computeAssignDecision({ ...base, state: 'draft' })).toEqual({
      kind: 'skip',
      reason: 'state',
    });
    expect(computeAssignDecision({ ...base, picked: true })).toEqual({
      kind: 'skip',
      reason: 'state',
    });
    for (const state of ['confirmed', 'waiting', 'partially_available']) {
      expect(computeAssignDecision({ ...base, state })).toEqual({
        kind: 'reserve',
        missingQuantity: 10,
      });
    }
    // force_qty skips the state filter.
    expect(computeAssignDecision({ ...base, state: 'assigned', forceQuantity: 5 })).toEqual({
      kind: 'reserve',
      missingQuantity: 5,
    });
  });

  test('a move with nothing missing is already assigned', () => {
    // compare(missing_reserved_uom_quantity, 0) <= 0 (:2169-2171).
    expect(computeAssignDecision({ ...base, reservedAvailability: 10 })).toEqual({
      kind: 'assigned',
    });
    expect(computeAssignDecision({ ...base, reservedAvailability: 12 })).toEqual({
      kind: 'assigned',
    });
    expect(computeAssignDecision({ ...base, forceQuantity: 0 })).toEqual({ kind: 'assigned' });
  });

  test('the missing quantity is converted HALF-UP to the product UoM', () => {
    // move.uom_id._compute_quantity(..., rounding_method='HALF-UP') (:2172)
    expect(
      computeAssignDecision({
        ...base,
        productUomQty: 0.0833,
        moveUom: dozen,
        productUom: unit,
      }),
    ).toEqual({ kind: 'reserve', missingQuantity: 1 });
    // _compute_quantity rounds even when both UoMs are the same.
    expect(computeAssignDecision({ ...base, productUomQty: 1.234 })).toEqual({
      kind: 'reserve',
      missingQuantity: 1.23,
    });
  });

  test('a bypassing move creates lines without reserving quants', () => {
    // _should_bypass_reservation branch (:2173-2211).
    expect(computeAssignDecision({ ...base, bypassReservation: true, hasMoveOrig: true })).toEqual({
      kind: 'bypass',
      missingQuantity: 10,
    });
  });

  test('a make-to-order move without origins waits', () => {
    // procure_method == 'make_to_order': continue (:2216-2217).
    expect(computeAssignDecision({ ...base, procureMethod: 'make_to_order' })).toEqual({
      kind: 'skip',
      reason: 'make_to_order',
    });
  });

  test('a move with origin moves goes to the chained distribution', () => {
    // :2232-2266: _get_available_move_lines decides the quantities there.
    expect(computeAssignDecision({ ...base, hasMoveOrig: true })).toEqual({
      kind: 'reserve-chained',
    });
  });

  test('a zero demand with a negative reservation is assigned', () => {
    // move.uom_id.is_zero(move.product_uom_qty) and not force_qty (:2213-2214).
    expect(computeAssignDecision({ ...base, productUomQty: 0, reservedAvailability: -1 })).toEqual({
      kind: 'assigned',
    });
  });

  test('a need that rounds to zero in the product UoM is assigned', () => {
    // :2220-2222: is_zero(need) after the UoM conversion.
    // 0.005 units is 0.0004 dozens, zero at 2 digits.
    expect(
      computeAssignDecision({
        ...base,
        productUomQty: 0.005,
        moveUom: unit,
        productUom: dozen,
      }),
    ).toEqual({ kind: 'assigned' });
  });
});

describe('classifyReservedQuantity (stock_move.py:2224-2231)', () => {
  test('nothing taken leaves the move unassigned', () => {
    expect(classifyReservedQuantity({ need: 1, taken: 0, digits: 2 })).toBe('unassigned');
    // taken is zero at the Product Unit precision
    expect(classifyReservedQuantity({ need: 1, taken: 0.004, digits: 2 })).toBe('unassigned');
  });

  test('the full need taken assigns the move', () => {
    expect(classifyReservedQuantity({ need: 1, taken: 1, digits: 2 })).toBe('assigned');
    // comparison at the Product Unit precision
    expect(classifyReservedQuantity({ need: 1, taken: 0.999, digits: 2 })).toBe('assigned');
  });

  test('anything else is partially available', () => {
    // test_unreserve_4 (test_move.py): 2 taken for a need of 3.
    expect(classifyReservedQuantity({ need: 3, taken: 2, digits: 2 })).toBe('partially_available');
    expect(classifyReservedQuantity({ need: 1, taken: 0.5, digits: 2 })).toBe(
      'partially_available',
    );
    expect(classifyReservedQuantity({ need: 1, taken: 2, digits: 2 })).toBe('partially_available');
    expect(classifyReservedQuantity({ need: 1, taken: 0.994, digits: 2 })).toBe(
      'partially_available',
    );
  });
});
