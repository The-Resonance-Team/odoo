import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { AvailableQuant, ReserveQuant } from '../index';
import { computeReserveQuantity, getAvailableQuantity, summarizeReservedQuantity } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_quant.py and stock_move.py.
// uom_data.xml reference units: Units (factor 1), Dozens (12).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const availableQuant = (
  quantity: number,
  reservedQuantity = 0,
  lotId: bigint | null = null,
): AvailableQuant => ({ quantity, reservedQuantity, lotId });

const reserveQuant = (overrides: Partial<ReserveQuant> = {}): ReserveQuant => ({
  quantity: 10,
  reservedQuantity: 0,
  lotId: null,
  locationId: 1n,
  packageId: null,
  ownerId: null,
  ...overrides,
});

describe('getAvailableQuantity (stock_quant.py:833-873)', () => {
  test('untracked quants sum on-hand minus reserved', () => {
    // available_quantity = sum(quantity) - sum(reserved_quantity) (:855-859)
    expect(
      getAvailableQuantity({
        quants: [availableQuant(10, 4), availableQuant(5, 1)],
        tracking: 'none',
        digits: 2,
      }),
    ).toBe(10);
  });

  test('a negative available quantity is clamped unless allow_negative', () => {
    // test_move.py:82-84: a supplier-location quant at -100 gives 0 by default
    // and -100 with allow_negative=True.
    const input = {
      quants: [availableQuant(0, 100)],
      tracking: 'none' as const,
      digits: 2,
    };
    expect(getAvailableQuantity(input)).toBe(0);
    expect(getAvailableQuantity({ ...input, allowNegative: true })).toBe(-100);
  });

  test('tracked quants are summed per lot and only positive buckets count', () => {
    // availaible_quantities per lot, then sum of buckets > 0 (:862-872).
    const quants = [availableQuant(5, 0, 1n), availableQuant(-2, 0, 2n), availableQuant(3)];
    expect(getAvailableQuantity({ quants, tracking: 'lot', digits: 2 })).toBe(8);
    expect(getAvailableQuantity({ quants, tracking: 'lot', allowNegative: true, digits: 2 })).toBe(
      6,
    );
  });

  test('a strict lot gather skips untracked quants', () => {
    // test_inventory.py:147-149: lot1 has 1 and an untracked quant has 10.
    // With lot_id=lot1, strict=False gives 11; strict=True skips the untracked
    // quant and gives 1. The gather itself is the caller's responsibility.
    const quants = [availableQuant(1, 0, 1n), availableQuant(10)];
    expect(
      getAvailableQuantity({ quants, tracking: 'lot', lotId: 1n, strict: false, digits: 2 }),
    ).toBe(11);
    expect(
      getAvailableQuantity({ quants, tracking: 'lot', lotId: 1n, strict: true, digits: 2 }),
    ).toBe(1);
    // strict=True without lot_id only gathers the untracked quant (:147-149).
    expect(
      getAvailableQuantity({
        quants: [availableQuant(10)],
        tracking: 'lot',
        strict: true,
        digits: 2,
      }),
    ).toBe(10);
  });

  test('an exactly zero available quantity stays zero', () => {
    expect(
      getAvailableQuantity({
        quants: [availableQuant(5, 5)],
        tracking: 'none',
        digits: 2,
      }),
    ).toBe(0);
  });
});

describe('computeReserveQuantity (stock_quant.py:874-954)', () => {
  test('several quants are reserved for one move, in order', () => {
    // The loop fills each quant up to quantity - reserved_quantity (:932-954).
    // test_unreserve_5 (test_move.py): a move of 5 reserves two quants of 3 and 2.
    const first = reserveQuant({ quantity: 3 });
    const second = reserveQuant({ quantity: 2, locationId: 2n });
    const allocations = computeReserveQuantity({
      quants: [first, second],
      quantity: 4,
      productUom: unit,
      tracking: 'none',
      digits: 2,
    });
    expect(allocations).toEqual([
      { quant: first, quantity: 3 },
      { quant: second, quantity: 1 },
    ]);
  });

  test('a partial reservation is capped by the available quantity', () => {
    // test_unreserve_4 (test_move.py): 2 in stock, 3 demanded, the move is
    // partially available and the quant is fully reserved.
    const quant = reserveQuant({ quantity: 2 });
    const allocations = computeReserveQuantity({
      quants: [quant],
      quantity: 3,
      productUom: unit,
      tracking: 'none',
      digits: 2,
    });
    expect(allocations).toEqual([{ quant, quantity: 2 }]);
  });

  test('a fully reserved quant is skipped', () => {
    const full = reserveQuant({ quantity: 5, reservedQuantity: 5 });
    const free = reserveQuant({ quantity: 5, locationId: 2n });
    const allocations = computeReserveQuantity({
      quants: [full, free],
      quantity: 5,
      productUom: unit,
      tracking: 'none',
      digits: 2,
    });
    expect(allocations).toEqual([{ quant: free, quantity: 5 }]);
  });

  test('unreserving more than reserved is rejected', () => {
    // stock_quant.py:920-922 raises UserError with this message.
    const quant = reserveQuant({ quantity: 10, reservedQuantity: 2 });
    expect(() =>
      computeReserveQuantity({
        quants: [quant],
        quantity: -3,
        productUom: unit,
        tracking: 'none',
        digits: 2,
        productDisplayName: 'Widget',
      }),
    ).toThrow('It is not possible to unreserve more products of Widget than you have in stock.');
  });

  test('a negative quantity unreserves across quants', () => {
    const first = reserveQuant({ quantity: 10, reservedQuantity: 3 });
    const second = reserveQuant({ quantity: 5, reservedQuantity: 2, locationId: 2n });
    const allocations = computeReserveQuantity({
      quants: [first, second],
      quantity: -4,
      productUom: unit,
      tracking: 'none',
      digits: 2,
    });
    expect(allocations).toEqual([
      { quant: first, quantity: -3 },
      { quant: second, quantity: -1 },
    ]);
  });

  test('a negative quant offsets the positive quant in the same key', () => {
    // test_unreserve_6 (test_move.py): quant -10 and quant 30/10 reserved in the
    // same location. A move of 10 only reserves 10 on the positive quant.
    const negative = reserveQuant({ quantity: -10 });
    const positive = reserveQuant({ quantity: 30, reservedQuantity: 10 });
    const allocations = computeReserveQuantity({
      quants: [negative, positive],
      quantity: 10,
      productUom: unit,
      tracking: 'none',
      digits: 2,
    });
    expect(allocations).toEqual([{ quant: positive, quantity: 10 }]);
  });

  test('the move UoM rounds the reservation at the Product Unit precision', () => {
    // stock_quant.py:905-913: 13 units in a move of dozens is 1.08 dozens
    // (DOWN) and comes back as 12.96 units (HALF-UP), never more than 13.
    const quant = reserveQuant({ quantity: 20 });
    const input = {
      quants: [quant],
      quantity: 13,
      productUom: unit,
      moveUom: dozen,
      tracking: 'none' as const,
      digits: 2,
    };
    expect(computeReserveQuantity(input)).toEqual([{ quant, quantity: 12.96 }]);
    // strict gathers work on exact characteristics and skip the round-trip.
    expect(computeReserveQuantity({ ...input, strict: true })).toEqual([{ quant, quantity: 13 }]);
  });

  test('a strict lot request caps at that lot available quantity', () => {
    // _get_reserve_quantity forwards lot_id to _get_available_quantity
    // (stock_quant.py:881-884): a strict gather still contains the untracked
    // quant, but the available quantity only counts the requested lot.
    const lot = reserveQuant({ quantity: 1, lotId: 1n });
    const untracked = reserveQuant({ quantity: 10, locationId: 2n });
    const input = {
      quants: [lot, untracked],
      quantity: 5,
      productUom: unit,
      tracking: 'lot' as const,
      strict: true,
      digits: 2,
    };
    expect(computeReserveQuantity({ ...input, lotId: 1n })).toEqual([{ quant: lot, quantity: 1 }]);
    // Without the lot, the gathered total of 11 caps the request at 5.
    const allocations = computeReserveQuantity(input);
    expect(allocations.reduce((total, allocation) => total + allocation.quantity, 0)).toBe(5);
  });

  test('a fractional serial number reserves nothing', () => {
    // stock_quant.py:915-918: a serial quantity that is not whole is zeroed.
    const quant = reserveQuant({ quantity: 10 });
    expect(
      computeReserveQuantity({
        quants: [quant],
        quantity: 1.5,
        productUom: unit,
        tracking: 'serial',
        digits: 2,
      }),
    ).toEqual([]);
    expect(
      computeReserveQuantity({
        quants: [quant],
        quantity: 1,
        productUom: unit,
        tracking: 'serial',
        digits: 2,
      }),
    ).toEqual([{ quant, quantity: 1 }]);
  });

  test('a zero request reserves nothing', () => {
    expect(
      computeReserveQuantity({
        quants: [reserveQuant()],
        quantity: 0,
        productUom: unit,
        tracking: 'none',
        digits: 2,
      }),
    ).toEqual([]);
  });
});

describe('summarizeReservedQuantity (stock_move.py:2003-2048)', () => {
  test('allocations on the same quant key are grouped and summed', () => {
    const first = reserveQuant({ lotId: 1n });
    const duplicate = reserveQuant({ lotId: 1n });
    const other = reserveQuant({ lotId: 2n });
    const summary = summarizeReservedQuantity([
      { quant: first, quantity: 3 },
      { quant: other, quantity: 1 },
      { quant: duplicate, quantity: 2 },
    ]);
    expect(summary.taken).toBe(6);
    expect(summary.groups).toEqual([
      { locationId: 1n, lotId: 1n, packageId: null, ownerId: null, quantity: 5 },
      { locationId: 1n, lotId: 2n, packageId: null, ownerId: null, quantity: 1 },
    ]);
  });

  test('an empty allocation list has no groups and no taken quantity', () => {
    expect(summarizeReservedQuantity([])).toEqual({ groups: [], taken: 0 });
  });
});
