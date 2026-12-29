import { describe, expect, test } from 'bun:test';

import {
  checkUnbuildAllowed,
  needQuantityPropagation,
  planSerialLots,
  shouldApplySerialNumbers,
  splitSerialNumbers,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/mrp_unbuild.py and wizard/.

describe('unbuild and quantity propagation', () => {
  // button_unbuild, mrp_unbuild.py:10-15.
  test('a subcontracted MO cannot be unbuilt', () => {
    expect(checkUnbuildAllowed(7n)).toBe('subcontracted-unbuild');
    expect(checkUnbuildAllowed(null)).toBeNull();
  });

  // _need_quantity_propagation, change_production_qty.py:12-15.
  test('quantity propagation stops on a subcontract destination', () => {
    expect(needQuantityPropagation(true, false)).toBe(true);
    expect(needQuantityPropagation(true, true)).toBe(false);
    expect(needQuantityPropagation(false, false)).toBe(false);
  });
});

describe('serial number wizard', () => {
  // mrp_production_serial_numbers.py:10-13.
  test('the custom path needs a subcontract move and serial numbers', () => {
    expect(shouldApplySerialNumbers(true, 'A')).toBe(true);
    expect(shouldApplySerialNumbers(true, '')).toBe(false);
    expect(shouldApplySerialNumbers(false, 'A')).toBe(false);
  });

  // mrp_production_serial_numbers.py:15.
  test('serial numbers are one per non-blank line, unstripped', () => {
    expect(splitSerialNumbers('A\n\n B \nC')).toEqual(['A', ' B ', 'C']);
    expect(splitSerialNumbers('')).toEqual([]);
  });

  // mrp_production_serial_numbers.py:16-36.
  test('sorted new lots advance the sequence only on its next value', () => {
    const sequence = {
      nextChar: (number: number) => 'TEST' + String(number).padStart(7, '0'),
      numberNextActual: 1,
    };
    const plan = planSerialLots({
      serialNumbers: 'TEST0000003\nTEST0000001\nTEST0000002',
      existingLots: [{ id: 5n, name: 'TEST0000001' }],
      productId: 10n,
      sequence,
    });
    expect(plan.lots).toEqual([
      { id: 5n, name: 'TEST0000001', created: false },
      { id: null, name: 'TEST0000002', created: true },
      { id: null, name: 'TEST0000003', created: true },
    ]);
    // TEST0000001 already exists, so nothing matches the next value 1.
    expect(plan.sequenceNumberNext).toBe(1);
    expect(
      planSerialLots({
        serialNumbers: 'TEST0000002\nTEST0000001',
        existingLots: [],
        productId: 10n,
        sequence,
      }).sequenceNumberNext,
    ).toBe(3);
  });

  test('names that are not the next sequence value do not advance it', () => {
    const plan = planSerialLots({
      serialNumbers: 'B\nA',
      existingLots: [],
      productId: 10n,
      sequence: { nextChar: (number: number) => 'TEST' + number, numberNextActual: 1 },
    });
    expect(plan.lots).toEqual([
      { id: null, name: 'A', created: true },
      { id: null, name: 'B', created: true },
    ]);
    expect(plan.sequenceNumberNext).toBe(1);
  });

  test('without a sequence the number is unchanged', () => {
    const plan = planSerialLots({
      serialNumbers: 'A',
      existingLots: [],
      productId: 10n,
      sequence: null,
    });
    expect(plan.sequenceNumberNext).toBeNull();
  });
});
