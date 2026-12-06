// Ports of Odoo 20 addons/uom/tests/test_uom.py, with the Odoo data records
// (uom_data.xml) resolved to their absolute factors.
//
// Each describe names the Odoo test and cites its lines. Values marked
// "asserted" are the literals Odoo asserts; values marked "derived" are the
// same scenario and rounding method executed against Odoo 20's real UomUom
// methods on synthetic record stand-ins (no ORM registry or database), so
// they check the port without claiming Odoo asserts them.
import { describe, expect, test } from 'bun:test';

import {
  checkQty,
  computePrice,
  computeQuantity,
  roundProductUnit,
  type UnitOfMeasure,
} from '../index';

// uom_data.xml: Units, Dozens (12), Pack of 6, g, kg (1000), t (1000 * 1000).
const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };
const pack6: UnitOfMeasure = { id: 3n, factor: 6, relativeFactor: 6 };
const gram: UnitOfMeasure = { id: 4n, factor: 1, relativeFactor: 1 };
const kg: UnitOfMeasure = { id: 5n, factor: 1000, relativeFactor: 1000 };
const ton: UnitOfMeasure = { id: 6n, factor: 1_000_000, relativeFactor: 1000 };

// test_20_rounding creates this unit; Product Unit digits are set to 0.
const score: UnitOfMeasure = { id: 7n, factor: 20, relativeFactor: 20 };

describe('Odoo test_10_conversion (test_uom.py:18-36)', () => {
  test('1020000 g -> t is 1.02 (asserted at :19-20)', () => {
    expect(computeQuantity(gram, 1_020_000, ton, { digits: 2 })).toBe(1.02);
  });

  test('price 2 g -> t is 2000000.0 (asserted at :22-23)', () => {
    expect(computePrice(2, gram, ton)).toBe(2_000_000.0);
  });

  test('1 dozen -> unit is 12.0 (asserted at :30-31)', () => {
    expect(computeQuantity(dozen, 1, unit, { digits: 2 })).toBe(12.0);
  });

  test('1234 g -> kg is 1.24 (asserted at :35-36)', () => {
    expect(computeQuantity(gram, 1234, kg, { digits: 2 })).toBe(1.24);
  });
});

describe('Odoo test_20_rounding (test_uom.py:38-47)', () => {
  test('UP: 2 units -> score is 1 (asserted at :46-47)', () => {
    expect(computeQuantity(unit, 2, score, { digits: 0 })).toBe(1);
  });

  test('HALF-UP: 2 units -> score is 0 (derived, same scenario)', () => {
    expect(computeQuantity(unit, 2, score, { digits: 0, roundingMethod: 'HALF-UP' })).toBe(0);
  });

  test('DOWN: 2 units -> score is 0 (derived, same scenario)', () => {
    expect(computeQuantity(unit, 2, score, { digits: 0, roundingMethod: 'DOWN' })).toBe(0);
  });

  test('the three methods separate at 15 units -> 0.75 score (derived)', () => {
    expect(computeQuantity(unit, 15, score, { digits: 0, roundingMethod: 'UP' })).toBe(1);
    expect(computeQuantity(unit, 15, score, { digits: 0, roundingMethod: 'HALF-UP' })).toBe(1);
    expect(computeQuantity(unit, 15, score, { digits: 0, roundingMethod: 'DOWN' })).toBe(0);
  });
});

describe('Odoo test_30_quantity (test_uom.py:49-59)', () => {
  test('same uom with DOWN is not rounded (asserted at :53-59)', () => {
    expect(checkQty(22.43, unit, unit, 2, 'DOWN')).toBe(22.43);
  });

  test('packaging 6 with DOWN rounds 22.43 down to 18 (derived)', () => {
    expect(checkQty(22.43, pack6, unit, 2, 'DOWN')).toBe(18);
  });

  test('packaging 6 with HALF-UP rounds 22.43 up to 24 (derived)', () => {
    expect(checkQty(22.43, pack6, unit, 2, 'HALF-UP')).toBe(24);
  });

  test('packaging 6 with UP rounds 22.43 up to 24 (derived)', () => {
    expect(checkQty(22.43, pack6, unit, 2, 'UP')).toBe(24);
  });

  test('a whole half pack separates DOWN from HALF-UP and UP (derived)', () => {
    expect(checkQty(15, pack6, unit, 2, 'DOWN')).toBe(12);
    expect(checkQty(15, pack6, unit, 2, 'HALF-UP')).toBe(18);
    expect(checkQty(15, pack6, unit, 2, 'UP')).toBe(18);
  });
});

describe('Odoo round and Product Unit precision', () => {
  test('HALF-UP is the default and DOWN truncates', () => {
    expect(roundProductUnit(2.675, 2)).toBe(2.68);
    expect(roundProductUnit(2.675, 2, 'DOWN')).toBe(2.67);
  });
});
