import { describe, expect, test } from 'bun:test';

import {
  computeExpirationDate,
  computeLotDates,
  computeLotDisplayName,
  computeProductExpiryAlert,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/production_lot.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/product_expiry/tests/test_stock_lot.py.

const NOW = '2026-12-17 10:00:00';

describe('computeLotDisplayName (_compute_display_name, :24-39)', () => {
  // test_compute_display_name (test_stock_lot.py:691-710).
  test('an expired lot is marked Expired', () => {
    expect(
      computeLotDisplayName({
        formattedDisplayName: true,
        useExpirationDate: true,
        name: 'LOT-00002',
        expirationDate: '2026-12-07 10:00:00',
        alertDate: null,
        now: NOW,
      }),
    ).toBe('LOT-00002\t--Expired--');
  });

  test('a lot in the alert window shows the expiration date', () => {
    expect(
      computeLotDisplayName({
        formattedDisplayName: true,
        useExpirationDate: true,
        name: 'LOT-00003',
        expirationDate: '2027-01-05 10:00:00',
        alertDate: '2026-12-11 10:00:00',
        now: NOW,
      }),
    ).toBe('LOT-00003\t--Expire on 2027-01-05 10:00:00--');
  });

  test('without a context or dates the base display name is kept', () => {
    const base = {
      useExpirationDate: true,
      name: 'LOT-00001',
      expirationDate: null,
      alertDate: null,
      now: NOW,
    };
    expect(computeLotDisplayName({ ...base, formattedDisplayName: true })).toBeNull();
    expect(
      computeLotDisplayName({
        ...base,
        formattedDisplayName: false,
        expirationDate: '2026-01-01 00:00:00',
      }),
    ).toBeNull();
  });

  test('a date outside the alert window keeps the plain name', () => {
    expect(
      computeLotDisplayName({
        formattedDisplayName: true,
        useExpirationDate: true,
        name: 'LOT-00004',
        expirationDate: '2027-06-01 00:00:00',
        alertDate: '2027-05-01 00:00:00',
        now: NOW,
      }),
    ).toBe('LOT-00004');
  });
});

describe('computeProductExpiryAlert (_compute_product_expiry_alert, :41-48)', () => {
  test('the expiration date reached or passed alerts', () => {
    expect(computeProductExpiryAlert('2026-12-17 10:00:00', NOW)).toBe(true);
    expect(computeProductExpiryAlert('2026-01-01 00:00:00', NOW)).toBe(true);
    expect(computeProductExpiryAlert('2026-12-17 10:00:01', NOW)).toBe(false);
  });

  test('a lot without expiration date never alerts', () => {
    expect(computeProductExpiryAlert(null, NOW)).toBe(false);
  });
});

describe('computeExpirationDate (_compute_expiration_date, :50-56)', () => {
  // test_03_onchange_expiration_date (test_stock_lot.py:236-291): the apple
  // product has expiration_time 10.
  test('an expirable lot without a date gets now plus the expiration time', () => {
    expect(
      computeExpirationDate({
        productUseExpirationDate: true,
        expirationDate: null,
        expirationTime: 10,
        now: NOW,
      }),
    ).toBe('2026-12-27 10:00:00');
  });

  test('an existing date is kept and a non-expirable product is cleared', () => {
    expect(
      computeExpirationDate({
        productUseExpirationDate: true,
        expirationDate: '2027-01-01 00:00:00',
        expirationTime: 10,
        now: NOW,
      }),
    ).toBe('2027-01-01 00:00:00');
    expect(
      computeExpirationDate({
        productUseExpirationDate: false,
        expirationDate: '2027-01-01 00:00:00',
        expirationTime: 10,
        now: NOW,
      }),
    ).toBeNull();
  });
});

describe('computeLotDates (_compute_dates, :58-79)', () => {
  const product = { id: 7n };
  const base = {
    productUseExpirationDate: true,
    product,
    originProduct: product,
    templateUseTime: 5,
    templateRemovalTime: 2,
    templateAlertTime: 6,
  };

  // test_03_onchange_expiration_date: a new apple lot gets the three dates
  // from its expiration date.
  test('a new lot derives the three dates from the expiration date', () => {
    expect(
      computeLotDates({
        ...base,
        originProduct: null,
        expirationDate: '2026-12-27 10:00:00',
        useDate: null,
        removalDate: null,
        alertDate: null,
        originExpirationDate: null,
        originUseDate: null,
        originRemovalDate: null,
        originAlertDate: null,
      }),
    ).toEqual({
      useDate: '2026-12-22 10:00:00',
      removalDate: '2026-12-25 10:00:00',
      alertDate: '2026-12-21 10:00:00',
    });
  });

  // test_apply_same_date_on_expiry_fields (test_stock_lot.py:565-584): all
  // template delays are 0, so every date equals the expiration date.
  test('zero template delays keep the dates equal to the expiration date', () => {
    expect(
      computeLotDates({
        ...base,
        templateUseTime: 0,
        templateRemovalTime: 0,
        templateAlertTime: 0,
        expirationDate: '2026-12-27 10:00:00',
        useDate: null,
        removalDate: null,
        alertDate: null,
        originExpirationDate: null,
        originUseDate: null,
        originRemovalDate: null,
        originAlertDate: null,
      }),
    ).toEqual({
      useDate: '2026-12-27 10:00:00',
      removalDate: '2026-12-27 10:00:00',
      alertDate: '2026-12-27 10:00:00',
    });
  });

  // test_03_onchange_expiration_date: after the first save, changing the
  // expiration date shifts the origin dates by the same delta.
  test('a changed expiration shifts the origin dates by the same delta', () => {
    expect(
      computeLotDates({
        ...base,
        expirationDate: '2027-01-16 10:00:00',
        useDate: '2026-12-22 10:00:00',
        removalDate: '2026-12-25 10:00:00',
        alertDate: '2026-12-21 10:00:00',
        originExpirationDate: '2026-12-27 10:00:00',
        originUseDate: '2026-12-22 10:00:00',
        originRemovalDate: '2026-12-25 10:00:00',
        originAlertDate: '2026-12-21 10:00:00',
      }),
    ).toEqual({
      useDate: '2027-01-11 10:00:00',
      removalDate: '2027-01-14 10:00:00',
      alertDate: '2027-01-10 10:00:00',
    });
  });

  test('an unset origin date stays unset when shifting', () => {
    expect(
      computeLotDates({
        ...base,
        expirationDate: '2027-01-16 10:00:00',
        useDate: '2026-12-22 10:00:00',
        removalDate: null,
        alertDate: null,
        originExpirationDate: '2026-12-27 10:00:00',
        originUseDate: '2026-12-22 10:00:00',
        originRemovalDate: null,
        originAlertDate: null,
      }),
    ).toEqual({ useDate: '2027-01-11 10:00:00', removalDate: null, alertDate: null });
  });

  // test_no_expiration_wizard_when_tracking_removed (test_stock_lot.py:780-808)
  // clears the tracking, which clears the expiration flag and all dates.
  test('a non-expirable product clears all three dates', () => {
    expect(
      computeLotDates({
        ...base,
        productUseExpirationDate: false,
        expirationDate: '2026-12-27 10:00:00',
        useDate: '2026-12-22 10:00:00',
        removalDate: '2026-12-25 10:00:00',
        alertDate: '2026-12-21 10:00:00',
        originExpirationDate: '2026-12-27 10:00:00',
        originUseDate: '2026-12-22 10:00:00',
        originRemovalDate: '2026-12-25 10:00:00',
        originAlertDate: '2026-12-21 10:00:00',
      }),
    ).toEqual({ useDate: null, removalDate: null, alertDate: null });
  });

  test('no branch keeps the current values', () => {
    expect(
      computeLotDates({
        ...base,
        expirationDate: null,
        useDate: '2026-12-22 10:00:00',
        removalDate: null,
        alertDate: null,
        originExpirationDate: null,
        originUseDate: null,
        originRemovalDate: null,
        originAlertDate: null,
      }),
    ).toEqual({ useDate: '2026-12-22 10:00:00', removalDate: null, alertDate: null });
  });
});
