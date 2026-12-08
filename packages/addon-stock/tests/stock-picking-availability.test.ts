import { describe, expect, test } from 'bun:test';

import { computeProductsAvailability } from '../index';
import type { AvailabilityMove, AvailabilityPicking } from '../index';

// Odoo 20 source: _compute_products_availability,
// odoo-old/addons/stock/models/stock_picking.py:271-301.

const move = (overrides: Partial<AvailabilityMove> = {}): AvailabilityMove => ({
  hasProduct: true,
  state: 'confirmed',
  forecastAvailability: 10,
  productQty: 10,
  forecastExpectedDate: null,
  ...overrides,
});

const picking = (overrides: Partial<AvailabilityPicking> = {}): AvailabilityPicking => ({
  state: 'assigned',
  pickingTypeCode: 'outgoing',
  scheduledDate: null,
  moves: [],
  ...overrides,
});

const available = (moves: AvailabilityMove[], uomDigits = 2) =>
  computeProductsAvailability({ picking: picking({ moves }), uomDigits });

describe('computeProductsAvailability', () => {
  test('a non-relevant picking state has no availability state', () => {
    for (const state of ['draft', 'done', 'cancel']) {
      expect(
        computeProductsAvailability({ picking: picking({ state, moves: [move()] }), uomDigits: 2 }),
      ).toEqual({ state: null, forecastDate: null });
    }
  });

  test('only outgoing and internal picking types are considered', () => {
    expect(
      computeProductsAvailability({
        picking: picking({ pickingTypeCode: 'incoming', moves: [move()] }),
        uomDigits: 2,
      }),
    ).toEqual({ state: null, forecastDate: null });
    expect(
      computeProductsAvailability({
        picking: picking({ pickingTypeCode: null, moves: [move()] }),
        uomDigits: 2,
      }),
    ).toEqual({ state: null, forecastDate: null });
    for (const state of ['waiting', 'confirmed', 'assigned']) {
      expect(
        computeProductsAvailability({
          picking: picking({ state, pickingTypeCode: 'internal', moves: [move()] }),
          uomDigits: 2,
        }),
      ).toEqual({ state: 'available', forecastDate: null });
    }
  });

  test('no forecast date leaves the picking available', () => {
    expect(available([])).toEqual({ state: 'available', forecastDate: null });
  });

  test('forecast below demand is late', () => {
    expect(available([move({ forecastAvailability: 4, productQty: 5 })])).toEqual({
      state: 'late',
      forecastDate: null,
    });
  });

  test('forecast equal to demand is available', () => {
    expect(available([move({ forecastAvailability: 5, productQty: 5 })])).toEqual({
      state: 'available',
      forecastDate: null,
    });
  });

  test('a draft move is compared against zero', () => {
    expect(available([move({ state: 'draft', forecastAvailability: -1, productQty: 5 })])).toEqual({
      state: 'late',
      forecastDate: null,
    });
    expect(available([move({ state: 'draft', forecastAvailability: 0, productQty: 5 })])).toEqual({
      state: 'available',
      forecastDate: null,
    });
  });

  test('a move without product is skipped', () => {
    expect(
      available([move({ hasProduct: false, forecastAvailability: -5, productQty: 5 })]),
    ).toEqual({ state: 'available', forecastDate: null });
  });

  test('the UoM precision decides a borderline shortage', () => {
    expect(available([move({ forecastAvailability: 9.996, productQty: 10 })], 2)).toEqual({
      state: 'available',
      forecastDate: null,
    });
    expect(available([move({ forecastAvailability: 9.996, productQty: 10 })], 3)).toEqual({
      state: 'late',
      forecastDate: null,
    });
  });

  test('an expected date before the scheduled date is expected', () => {
    const expected = new Date('2026-01-10T10:00:00Z');
    expect(
      computeProductsAvailability({
        picking: picking({
          scheduledDate: new Date('2026-01-15T10:00:00Z'),
          moves: [move({ forecastExpectedDate: expected })],
        }),
        uomDigits: 2,
      }),
    ).toEqual({ state: 'expected', forecastDate: expected });
  });

  test('an expected date after the scheduled date is late', () => {
    const expected = new Date('2026-01-20T10:00:00Z');
    expect(
      computeProductsAvailability({
        picking: picking({
          scheduledDate: new Date('2026-01-15T10:00:00Z'),
          moves: [move({ forecastExpectedDate: expected })],
        }),
        uomDigits: 2,
      }),
    ).toEqual({ state: 'late', forecastDate: expected });
  });

  test('without a scheduled date an expected date is expected', () => {
    const expected = new Date('2026-01-20T10:00:00Z');
    expect(
      computeProductsAvailability({
        picking: picking({
          scheduledDate: null,
          moves: [move({ forecastExpectedDate: expected })],
        }),
        uomDigits: 2,
      }),
    ).toEqual({ state: 'expected', forecastDate: expected });
  });

  test('the latest forecast expected date is used', () => {
    const early = new Date('2026-01-10T10:00:00Z');
    const late = new Date('2026-01-20T10:00:00Z');
    expect(
      computeProductsAvailability({
        picking: picking({
          scheduledDate: new Date('2026-01-15T10:00:00Z'),
          moves: [
            move({ forecastExpectedDate: early }),
            move({ forecastExpectedDate: null }),
            move({ forecastExpectedDate: late }),
          ],
        }),
        uomDigits: 2,
      }),
    ).toEqual({ state: 'late', forecastDate: late });
  });
});
