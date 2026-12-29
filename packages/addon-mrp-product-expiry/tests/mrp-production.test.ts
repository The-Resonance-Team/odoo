import { describe, expect, test } from 'bun:test';

import {
  buildExpiredLotsAction,
  computeExpiredContext,
  computeExpiredLotIds,
  computeExpiredLotsCheck,
  computePreButtonMarkDone,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_product_expiry/models/mrp_production.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/mrp_product_expiry/tests/test_mrp_product_expiry.py.

const expiredLine = { lotId: 11n, lotProductExpiryAlert: true };
const otherExpiredLine = { lotId: 12n, lotProductExpiryAlert: true };
const goodLine = { lotId: 10n, lotProductExpiryAlert: false };
const noLotLine = { lotId: null, lotProductExpiryAlert: false };

describe('computeExpiredLotIds (_check_expired_lots, :21)', () => {
  // test_02_product_produce_using_expired (test_mrp_product_expiry.py:87-109).
  test('an expired lot on a raw move line is kept', () => {
    expect(computeExpiredLotIds([expiredLine])).toEqual([11n]);
  });

  // test_01_product_produce (test_mrp_product_expiry.py:64-85).
  test('a non-expired lot and a line without a lot are dropped', () => {
    expect(computeExpiredLotIds([goodLine, noLotLine])).toEqual([]);
  });

  test('lots are deduplicated in line order', () => {
    expect(computeExpiredLotIds([expiredLine, otherExpiredLine, expiredLine])).toEqual([11n, 12n]);
  });
});

describe('computeExpiredContext (_get_expired_context, :33-39)', () => {
  test('the caller context is kept and gets the lots and production ids', () => {
    expect(
      computeExpiredContext({
        context: { active_id: 7 },
        expiredLotIds: [11n, 12n],
        productionIds: [3n],
      }),
    ).toEqual({
      active_id: 7,
      default_lot_ids: [[6, 0, [11n, 12n]]],
      default_production_ids: [3n],
    });
  });

  test('existing default keys are overridden', () => {
    expect(
      computeExpiredContext({
        context: { default_lot_ids: [[6, 0, [1n]]], default_production_ids: [2n] },
        expiredLotIds: [11n],
        productionIds: [3n],
      }),
    ).toEqual({
      default_lot_ids: [[6, 0, [11n]]],
      default_production_ids: [3n],
    });
  });
});

describe('buildExpiredLotsAction (:23-31)', () => {
  // test_02 asserts res["res_model"] (test_mrp_product_expiry.py:106-109).
  test('the action opens the expiry confirmation wizard with the expired context', () => {
    expect(
      buildExpiredLotsAction({
        context: { active_id: 7 },
        expiredLotIds: [11n],
        productionIds: [3n],
      }),
    ).toEqual({
      name: 'Confirmation',
      type: 'ir.actions.act_window',
      res_model: 'expiry.picking.confirmation',
      view_mode: 'form',
      views: [[false, 'form']],
      target: 'new',
      context: {
        active_id: 7,
        default_lot_ids: [[6, 0, [11n]]],
        default_production_ids: [3n],
      },
    });
  });

  test('the action name is the caller translation', () => {
    expect(
      buildExpiredLotsAction({
        context: {},
        expiredLotIds: [],
        productionIds: [],
        actionName: 'Confirmation traduite',
      }).name,
    ).toBe('Confirmation traduite');
  });
});

describe('computeExpiredLotsCheck (_check_expired_lots, :16-31)', () => {
  const base = { context: { active_id: 7 }, productionIds: [3n] };

  test('skip_expired returns no action after the wizard was confirmed', () => {
    expect(
      computeExpiredLotsCheck({ ...base, skipExpired: true, moveLines: [expiredLine] }),
    ).toBeNull();
  });

  test('an expired lot returns the confirmation action', () => {
    expect(
      computeExpiredLotsCheck({ ...base, skipExpired: false, moveLines: [expiredLine] }),
    ).toEqual(
      buildExpiredLotsAction({
        context: base.context,
        expiredLotIds: [11n],
        productionIds: base.productionIds,
      }),
    );
  });

  test('no expired lot returns no action', () => {
    expect(
      computeExpiredLotsCheck({ ...base, skipExpired: false, moveLines: [goodLine] }),
    ).toBeNull();
  });
});

describe('computePreButtonMarkDone (pre_button_mark_done, :10-14)', () => {
  // test_01: res is True without expired components (:83-85).
  test('without an expired lot the super result passes through', () => {
    expect(
      computePreButtonMarkDone({
        context: {},
        productionIds: [3n],
        skipExpired: false,
        moveLines: [goodLine],
        superResult: true,
      }),
    ).toBe(true);
  });

  // test_02: res is not None and its res_model is the wizard (:106-109).
  test('an expired lot returns the action instead of the super result', () => {
    const res = computePreButtonMarkDone({
      context: {},
      productionIds: [3n],
      skipExpired: false,
      moveLines: [expiredLine],
      superResult: true,
    });
    expect(res).not.toBe(true);
    expect((res as Record<string, unknown>).res_model).toBe('expiry.picking.confirmation');
  });
});
