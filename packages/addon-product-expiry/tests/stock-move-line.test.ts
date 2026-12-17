import { describe, expect, test } from 'bun:test';

import {
  computeMoveLineExpirationDate,
  computeMoveLineRemovalDate,
  computeNewLotVals,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/stock_move_line.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/product_expiry/tests/test_stock_lot.py.

describe('computeMoveLineExpirationDate (_compute_expiration_date, stock_move_line.py:20-31)', () => {
  const base = {
    hasLot: false,
    lotExpirationDate: null,
    pickingTypeUseCreateLots: true,
    productUseExpirationDate: true,
    productExpirationTime: 10,
    currentExpirationDate: null,
    pickingScheduledDate: '2026-12-20 08:00:00',
    today: '2026-12-17 10:00:00',
  };

  // test_compute_expiration_date_from_scheduled_date (test_stock_lot.py:668-689).
  test('the scheduled date plus the expiration time fills a receipt line', () => {
    expect(computeMoveLineExpirationDate(base)).toBe('2026-12-30 08:00:00');
  });

  // test_apply_lot_date_on_sml (test_stock_lot.py:520-563).
  test('a lot expiration date wins over the computed default', () => {
    expect(
      computeMoveLineExpirationDate({
        ...base,
        hasLot: true,
        lotExpirationDate: '2027-01-01 00:00:00',
        currentExpirationDate: '2026-12-30 08:00:00',
      }),
    ).toBe('2027-01-01 00:00:00');
    expect(
      computeMoveLineExpirationDate({ ...base, hasLot: true, lotExpirationDate: null }),
    ).toBeNull();
  });

  test('an existing expiration is kept and today is the fallback', () => {
    expect(
      computeMoveLineExpirationDate({
        ...base,
        pickingScheduledDate: null,
        currentExpirationDate: '2026-12-29 00:00:00',
      }),
    ).toBe('2026-12-29 00:00:00');
    expect(computeMoveLineExpirationDate({ ...base, pickingScheduledDate: null })).toBe(
      '2026-12-27 10:00:00',
    );
  });

  test('a non-expirable product is cleared on a create-lots receipt', () => {
    expect(
      computeMoveLineExpirationDate({
        ...base,
        productUseExpirationDate: false,
        currentExpirationDate: '2026-12-29 00:00:00',
      }),
    ).toBeNull();
  });

  test('a line that does not create lots keeps its value', () => {
    expect(
      computeMoveLineExpirationDate({
        ...base,
        pickingTypeUseCreateLots: false,
        currentExpirationDate: '2026-12-29 00:00:00',
      }),
    ).toBe('2026-12-29 00:00:00');
  });
});

describe('computeMoveLineRemovalDate (_compute_removal_date, stock_move_line.py:33-42)', () => {
  const base = {
    lotRemovalDate: null,
    pickingTypeUseCreateLots: true,
    productUseExpirationDate: true,
    productRemovalTime: 2,
    expirationDate: '2026-12-30 08:00:00',
    currentRemovalDate: null,
  };

  // test_lot_dates_form_update (test_stock_lot.py:746-778): removal is the
  // expiration minus removal_time (2 days for the apple product).
  test('a receipt line removal date is the expiration minus the removal time', () => {
    expect(computeMoveLineRemovalDate(base)).toBe('2026-12-28 08:00:00');
  });

  test('the lot removal date wins', () => {
    expect(computeMoveLineRemovalDate({ ...base, lotRemovalDate: '2026-12-31 00:00:00' })).toBe(
      '2026-12-31 00:00:00',
    );
  });

  test('a missing expiration or non-expirable product is cleared', () => {
    expect(computeMoveLineRemovalDate({ ...base, expirationDate: null })).toBeNull();
    expect(computeMoveLineRemovalDate({ ...base, productUseExpirationDate: false })).toBeNull();
  });

  test('a line that does not create lots keeps its value', () => {
    expect(
      computeMoveLineRemovalDate({
        ...base,
        pickingTypeUseCreateLots: false,
        currentRemovalDate: '2026-12-29 00:00:00',
      }),
    ).toBe('2026-12-29 00:00:00');
  });
});

describe('computeNewLotVals (_prepare_new_lot_vals, stock_move_line.py:44-48)', () => {
  test('the expiration date is copied when set', () => {
    expect(computeNewLotVals({ name: 'L1' }, '2026-12-30 08:00:00')).toEqual({
      name: 'L1',
      expiration_date: '2026-12-30 08:00:00',
    });
    expect(computeNewLotVals({ name: 'L1' }, null)).toEqual({ name: 'L1' });
  });
});
