// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py:412-441
// (_compute_components_availability). Odoo case: test_order.py:1774-1835
// (draft false, Not Available, late, expected, then Available).
import { describe, expect, test } from 'bun:test';

import { computeComponentsAvailability } from '../index';

import type { ComponentAvailabilityMove } from '../index';

const move = (overrides: Partial<ComponentAvailabilityMove> = {}): ComponentAvailabilityMove => ({
  hasProduct: true,
  state: 'confirmed',
  forecastAvailability: 0,
  productQty: 10,
  forecastExpectedDate: null,
  ...overrides,
});

describe('computeComponentsAvailability (mrp_production.py:412-441)', () => {
  test('draft, cancelled and done productions have no component status', () => {
    for (const state of ['draft', 'cancel', 'done']) {
      expect(
        computeComponentsAvailability({ state, dateStart: null, moves: [move()], uomDigits: 2 }),
      ).toEqual({ state: null, forecastDate: null });
    }
  });

  test('enough availability for every move is available', () => {
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [
          move({ forecastAvailability: 10 }),
          move({ forecastAvailability: 12, productQty: 3 }),
        ],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'available', forecastDate: null });
  });

  test('partially available components make the production unavailable', () => {
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ forecastAvailability: 10 }), move({ forecastAvailability: 5 })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'unavailable', forecastDate: null });
  });

  test('a draft move compares its forecast against zero', () => {
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ state: 'draft', forecastAvailability: -1 })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'unavailable', forecastDate: null });
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ state: 'draft', forecastAvailability: 0 })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'available', forecastDate: null });
  });

  test('moves without a product never make the production unavailable', () => {
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ hasProduct: false, forecastAvailability: -5 })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'available', forecastDate: null });
  });

  test('the comparison uses the Product Unit precision', () => {
    // 9.999 rounds to 10.00 at two digits, so it is not below the demand.
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ forecastAvailability: 9.999, productQty: 10 })],
        uomDigits: 2,
      }).state,
    ).toBe('available');
    // At one digit 9.94 rounds to 9.9 and stays short.
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ forecastAvailability: 9.94, productQty: 10 })],
        uomDigits: 1,
      }).state,
    ).toBe('unavailable');
  });

  test('a forecast date after date_start is late', () => {
    // test_order.py:1807-1808: incoming components dated tomorrow, start now.
    const forecast = new Date('2026-01-02T00:00:00Z');
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: new Date('2026-01-01T00:00:00Z'),
        moves: [move({ forecastAvailability: 10, forecastExpectedDate: forecast })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'late', forecastDate: forecast });
  });

  test('a forecast date before date_start is expected', () => {
    // test_order.py:1810-1814: date_start moved after the forecast date.
    const forecast = new Date('2026-01-02T00:00:00Z');
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: new Date('2026-01-03T00:00:00Z'),
        moves: [move({ forecastAvailability: 10, forecastExpectedDate: forecast })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'expected', forecastDate: forecast });
  });

  test('the latest forecast date is the one compared', () => {
    const first = new Date('2026-01-02T00:00:00Z');
    const second = new Date('2026-01-04T00:00:00Z');
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: new Date('2026-01-03T00:00:00Z'),
        moves: [
          move({ forecastAvailability: 10, forecastExpectedDate: first }),
          move({ forecastAvailability: 10, forecastExpectedDate: second }),
        ],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'late', forecastDate: second });
  });

  test('a forecast date without date_start keeps the initial available state', () => {
    const forecast = new Date('2026-01-02T00:00:00Z');
    expect(
      computeComponentsAvailability({
        state: 'confirmed',
        dateStart: null,
        moves: [move({ forecastAvailability: 10, forecastExpectedDate: forecast })],
        uomDigits: 2,
      }),
    ).toEqual({ state: 'available', forecastDate: forecast });
  });
});
