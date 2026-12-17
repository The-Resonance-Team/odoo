import { describe, expect, test } from 'bun:test';

import {
  buildExpiredWizardAction,
  computeExpiredPickingIds,
  computePreActionDoneHook,
  selectExpiredMoveLines,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/stock_picking.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/product_expiry/tests/test_stock_lot.py.

const NOW = '2026-12-17 10:00:00';

const goodLine = {
  picked: true,
  lotProductExpiryAlert: false,
  removalDate: '2027-01-01 00:00:00',
  pickingId: 1n,
  lotId: 10n,
  lotName: 'good',
  productDisplayName: 'Apple',
};
const expiredLotLine = {
  ...goodLine,
  pickingId: 2n,
  lotId: 11n,
  lotName: 'expired-lot',
  lotProductExpiryAlert: true,
};
const expiredRemovalLine = {
  ...goodLine,
  pickingId: 2n,
  lotId: 12n,
  lotName: 'expired-removal',
  removalDate: '2026-12-17 09:00:00',
};
const notPickedLine = {
  ...goodLine,
  picked: false,
  lotProductExpiryAlert: true,
};

describe('selectExpiredMoveLines (_get_expired_move_lines, :50-54)', () => {
  // test_05_confirmation_on_delivery (test_stock_lot.py:386-491) and
  // test_no_expiration_wizard_for_zero_qty_done (:863-912).
  test('only picked lines with an expired lot or removal date are kept', () => {
    expect(
      selectExpiredMoveLines(
        [goodLine, expiredLotLine, expiredRemovalLine, notPickedLine],
        NOW,
      ).map((line) => line.lotId),
    ).toEqual([11n, 12n]);
  });

  test('a removal date exactly now is expired', () => {
    expect(selectExpiredMoveLines([{ ...goodLine, removalDate: NOW }], NOW).length).toBe(1);
  });
});

describe('computeExpiredPickingIds (_check_expired_lots, :21-23)', () => {
  test('the picking ids are deduplicated in line order', () => {
    expect(computeExpiredPickingIds([expiredLotLine, goodLine, expiredRemovalLine])).toEqual([
      2n,
      1n,
    ]);
  });
});

describe('computePreActionDoneHook (_pre_action_done_hook, :11-19)', () => {
  test('a successful hook with expired pickings warns', () => {
    expect(
      computePreActionDoneHook({ resIsTrue: true, skipExpired: false, expiredPickingIds: [2n] }),
    ).toEqual({ warn: true, pickingIds: [2n] });
  });

  // The skip_expired context key is set once the user confirmed the wizard.
  test('the confirmed wizard and a non-True super result do not warn', () => {
    expect(
      computePreActionDoneHook({ resIsTrue: true, skipExpired: true, expiredPickingIds: [2n] }),
    ).toEqual({ warn: false, pickingIds: [] });
    expect(
      computePreActionDoneHook({ resIsTrue: false, skipExpired: false, expiredPickingIds: [2n] }),
    ).toEqual({ warn: false, pickingIds: [] });
  });

  test('no expired picking does not warn', () => {
    expect(
      computePreActionDoneHook({ resIsTrue: true, skipExpired: false, expiredPickingIds: [] }),
    ).toEqual({ warn: false, pickingIds: [] });
  });
});

describe('buildExpiredWizardAction (_action_generate_expired_wizard, :25-48)', () => {
  // test_expiry_wizard_displays_lot_name_when_lot_not_created
  // (test_stock_lot.py:837-861): the wizard shows the not-yet-created lot name.
  test('the action carries the pickings, lots and first expired line names', () => {
    expect(
      buildExpiredWizardAction({
        viewId: 9,
        pickingIds: [2n],
        expiredLotIds: [11n, 12n],
        expiredProductName: 'Apple',
        expiredLotName: 'new-expired-lot',
        context: { active_id: 2 },
      }),
    ).toEqual({
      name: 'Confirmation',
      type: 'ir.actions.act_window',
      res_model: 'expiry.picking.confirmation',
      view_mode: 'form',
      views: [[9, 'form']],
      view_id: 9,
      target: 'new',
      context: {
        active_id: 2,
        default_picking_ids: [[6, 0, [2n]]],
        default_lot_ids: [[6, 0, [11n, 12n]]],
        expired_product_name: 'Apple',
        expired_lot_name: 'new-expired-lot',
      },
    });
  });
});
