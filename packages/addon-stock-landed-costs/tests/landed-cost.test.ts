import { describe, expect, test } from 'bun:test';

import {
  LANDED_COST_DEFAULTS,
  LANDED_COST_ORDER,
  LANDED_COST_STATES,
  ONLY_DRAFT_CAN_VALIDATE_MESSAGE,
  TARGET_MODELS,
  VALIDATED_CANNOT_CANCEL_MESSAGE,
  buildPickingAction,
  checkCanCancel,
  checkCanValidate,
  computeAllowedProductIds,
  computePickingIdsOnTargetModelChange,
  computePickingsCount,
  computeTotalAmount,
  getTargetedMoveIds,
  isNewLandedCostName,
  selectDefaultAccountJournal,
  selectTrackLogDefaultSubtype,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py
// (lines cited per describe).

describe('stock.landed.cost declarations', () => {
  test('the target model, states, defaults and order (:23, :36-39, :54-58)', () => {
    expect(TARGET_MODELS).toEqual([{ value: 'picking', label: 'Transfers' }]);
    expect(LANDED_COST_STATES).toEqual([
      { value: 'draft', label: 'Draft' },
      { value: 'done', label: 'Posted' },
      { value: 'cancel', label: 'Cancelled' },
    ]);
    expect(LANDED_COST_DEFAULTS).toEqual({ targetModel: 'picking', state: 'draft' });
    expect(LANDED_COST_ORDER).toBe('date desc, id desc');
  });
});

describe('stock.landed.cost computes', () => {
  test('_compute_total_amount (:72-76)', () => {
    expect(computeTotalAmount([])).toBe(0);
    expect(computeTotalAmount([{ priceUnit: 10.5 }, { priceUnit: 4.5 }])).toBe(15);
  });

  test('_compute_pickings_count (:77-81)', () => {
    expect(computePickingsCount([])).toBe(0);
    expect(computePickingsCount([1n, 2n])).toBe(2);
  });

  test('_get_targeted_move_ids (:268-269) is a deduplicated union', () => {
    expect(getTargetedMoveIds([{ moveIds: [3n, 1n] }, { moveIds: [1n, 2n] }])).toEqual([
      3n,
      1n,
      2n,
    ]);
  });

  test('_compute_allowed_product_ids (:82-86) deduplicates products', () => {
    expect(
      computeAllowedProductIds([{ productId: 5n }, { productId: 5n }, { productId: 6n }]),
    ).toEqual([5n, 6n]);
  });

  test('_onchange_target_model (:87-91) clears transfers off the picking target', () => {
    expect(computePickingIdsOnTargetModelChange('picking', [1n, 2n])).toEqual([1n, 2n]);
    expect(computePickingIdsOnTargetModelChange('purchase', [1n, 2n])).toEqual([]);
  });

  test('_default_account_journal_id (:25-28): company journal, else the fallback', () => {
    expect(selectDefaultAccountJournal(3n, 4n)).toBe(3n);
    expect(selectDefaultAccountJournal(null, 4n)).toBe(4n);
    expect(selectDefaultAccountJournal(null, null)).toBeNull();
  });

  test('_track_log_get_default_subtype (:102-106)', () => {
    const base = { state: 'done', openSubtypeRef: 'open', defaultSubtypeRef: 'default' };
    expect(selectTrackLogDefaultSubtype({ ...base, trackedFieldNames: ['state'] })).toBe('open');
    expect(selectTrackLogDefaultSubtype({ ...base, trackedFieldNames: ['amount_total'] })).toBe(
      'default',
    );
    expect(
      selectTrackLogDefaultSubtype({ ...base, state: 'draft', trackedFieldNames: ['state'] }),
    ).toBe('default');
  });

  test('create name default (:92-97)', () => {
    expect(isNewLandedCostName(undefined, 'New')).toBe(true);
    expect(isNewLandedCostName('New', 'New')).toBe(true);
    expect(isNewLandedCostName('LC/0001', 'New')).toBe(false);
    // A present but empty name is Odoo's False, not the default.
    expect(isNewLandedCostName(null, 'New')).toBe(false);
  });
});

describe('_check_can_validate (:270-277)', () => {
  test('a draft cost with targeted moves validates', () => {
    expect(
      checkCanValidate([
        { state: 'draft', targetedMoveCount: 2, targetModelDescription: 'Transfers' },
      ]),
    ).toBeNull();
  });

  test('only draft costs validate', () => {
    expect(
      checkCanValidate([
        { state: 'done', targetedMoveCount: 2, targetModelDescription: 'Transfers' },
      ]),
    ).toBe(ONLY_DRAFT_CAN_VALIDATE_MESSAGE);
  });

  test('a cost without targeted moves names the target', () => {
    expect(
      checkCanValidate([
        { state: 'draft', targetedMoveCount: 0, targetModelDescription: 'Transfers' },
      ]),
    ).toBe('Please define Transfers on which those additional costs should apply.');
  });
});

describe('button_cancel (:107-112)', () => {
  test('a done cost cannot be cancelled', () => {
    expect(checkCanCancel(['draft', 'done'])).toBe(VALIDATED_CANNOT_CANCEL_MESSAGE);
  });

  test('draft and cancelled costs can', () => {
    expect(checkCanCancel(['draft', 'cancel'])).toBeNull();
  });
});

describe('action_view_pickings (:253-266)', () => {
  test('no transfer opens the list', () => {
    expect(buildPickingAction([])).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'stock.picking',
      view_mode: 'list,form',
    });
  });

  test('one transfer opens its form', () => {
    expect(buildPickingAction([7n])).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'stock.picking',
      view_mode: 'form',
      res_id: 7n,
    });
  });

  test('several transfers open a filtered list', () => {
    expect(buildPickingAction([7n, 8n])).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'stock.picking',
      view_mode: 'list,form',
      name: 'Transfers',
      domain: [['id', 'in', [7n, 8n]]],
    });
  });
});
