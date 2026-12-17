import { describe, expect, test } from 'bun:test';

import { ALERT_ACTIVITY_NOTE, ALERT_ACTIVITY_SUMMARY, planAlertDateExceeded } from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/production_lot.py
// (pinned 67611077d3ee), _alert_date_exceeded at lines 81-107. Odoo cases:
// addons/product_expiry/tests/test_stock_lot.py.

describe('planAlertDateExceeded (_alert_date_exceeded, :81-107)', () => {
  const lots = [
    {
      id: 1n,
      alertDate: '2026-12-01 00:00:00',
      reminded: false,
      companyResponsibleId: 10n,
      productResponsibleId: 11n,
    },
    {
      id: 2n,
      alertDate: '2026-12-01 00:00:00',
      reminded: false,
      companyResponsibleId: null,
      productResponsibleId: 11n,
    },
    {
      id: 3n,
      alertDate: '2026-12-01 00:00:00',
      reminded: false,
      companyResponsibleId: null,
      productResponsibleId: null,
    },
    {
      id: 4n,
      alertDate: '2027-01-01 00:00:00',
      reminded: false,
      companyResponsibleId: 10n,
      productResponsibleId: null,
    },
    {
      id: 5n,
      alertDate: '2026-12-01 00:00:00',
      reminded: true,
      companyResponsibleId: 10n,
      productResponsibleId: null,
    },
  ];
  const quants = [
    { lotId: 1n, quantity: 4, locationUsage: 'internal' },
    { lotId: 2n, quantity: 1, locationUsage: 'internal' },
    { lotId: 3n, quantity: 1, locationUsage: 'internal' },
    // no positive internal stock for lot 4: not reminded even in the future
    { lotId: 4n, quantity: 0, locationUsage: 'internal' },
    { lotId: 4n, quantity: 2, locationUsage: 'customer' },
  ];

  // test_00_stock_production_lot (test_stock_lot.py:33-128): an activity is
  // created once and the lot is marked reminded so a rerun creates none.
  test('lots with stock get one activity and are marked reminded', () => {
    const plan = planAlertDateExceeded({ lots, quants, today: '2026-12-17', superuserId: 1n });
    expect(plan.remindedLotIds).toEqual([1n, 2n, 3n]);
    expect(plan.activities).toEqual([
      { lotId: 1n, userId: 10n, note: ALERT_ACTIVITY_NOTE, summary: ALERT_ACTIVITY_SUMMARY },
      { lotId: 2n, userId: 11n, note: ALERT_ACTIVITY_NOTE, summary: ALERT_ACTIVITY_SUMMARY },
      { lotId: 3n, userId: 1n, note: ALERT_ACTIVITY_NOTE, summary: ALERT_ACTIVITY_SUMMARY },
    ]);
  });

  // test_01_stock_production_lot (:130-185): a future alert date is skipped.
  test('a future alert date is skipped', () => {
    const plan = planAlertDateExceeded({
      lots: [lots[3]],
      quants: [{ lotId: 4n, quantity: 5, locationUsage: 'internal' }],
      today: '2026-12-17',
      superuserId: 1n,
    });
    expect(plan).toEqual({ activities: [], remindedLotIds: [] });
  });

  // test_02_stock_production_lot (:187-234): a lot without alert date is skipped.
  test('a lot without alert date is skipped', () => {
    const plan = planAlertDateExceeded({
      lots: [{ ...lots[0], alertDate: null }],
      quants: [{ lotId: 1n, quantity: 5, locationUsage: 'internal' }],
      today: '2026-12-17',
      superuserId: 1n,
    });
    expect(plan).toEqual({ activities: [], remindedLotIds: [] });
  });

  test('an alert date later today is not reached at midnight', () => {
    const plan = planAlertDateExceeded({
      lots: [{ ...lots[0], alertDate: '2026-12-17 10:00:00' }],
      quants: [{ lotId: 1n, quantity: 5, locationUsage: 'internal' }],
      today: '2026-12-17',
      superuserId: 1n,
    });
    expect(plan).toEqual({ activities: [], remindedLotIds: [] });
  });
});
