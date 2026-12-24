import { describe, expect, test } from 'bun:test';

import {
  PORTAL_WRITEABLE_FIELDS,
  canMergeProductions,
  checkPortalProductionWrite,
  computeBomProductIds,
  hasWorkorders,
  markDoneContext,
  planSplitSubcontracting,
  planSubcontractDateStart,
  shouldPostponeDateFinished,
  shouldPropagateSubcontractQty,
  shouldSyncSubcontractReceipt,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/mrp_production.py.

describe('subcontracting production', () => {
  // write portal access, mrp_production.py:59-63.
  test('a portal user may only write the portal fields', () => {
    expect(PORTAL_WRITEABLE_FIELDS).toContain('product_qty');
    expect(
      checkPortalProductionWrite({
        isPortal: true,
        isSuperuser: false,
        keys: ['product_qty', 'date_start'],
      }),
    ).toEqual(['date_start']);
    expect(
      checkPortalProductionWrite({ isPortal: true, isSuperuser: true, keys: ['date_start'] }),
    ).toEqual([]);
    expect(
      checkPortalProductionWrite({ isPortal: false, isSuperuser: false, keys: ['date_start'] }),
    ).toEqual([]);
  });

  // write date_start branch, mrp_production.py:65-74.
  test('from_subcontract shifts the start date by the BoM produce delay', () => {
    const date = new Date('2024-01-10T00:00:00Z');
    expect(
      planSubcontractDateStart(date, [{ produceDelayDays: 2 }, { produceDelayDays: null }]),
    ).toEqual([new Date('2024-01-08T00:00:00Z'), new Date('2024-01-10T00:00:00Z')]);
    expect(planSubcontractDateStart(date, [{ produceDelayDays: 0 }])).toEqual([date]);
  });

  // pre_button_mark_done, mrp_production.py:86-89.
  test('a subcontracted MO skips consumption', () => {
    expect(markDoneContext(true)).toEqual({ skipConsumption: true });
    expect(markDoneContext(false)).toEqual({});
  });

  // action_merge, mrp_production.py:117-121.
  test('a subcontracted MO cannot be merged', () => {
    expect(canMergeProductions([false, false])).toBe(true);
    expect(canMergeProductions([false, true])).toBe(false);
  });

  // _should_postpone_date_finished, mrp_production.py:92-93.
  test('a subcontracted MO does not postpone the finished date', () => {
    expect(shouldPostponeDateFinished(true, false)).toBe(true);
    expect(shouldPostponeDateFinished(true, true)).toBe(false);
    expect(shouldPostponeDateFinished(false, false)).toBe(false);
  });

  // _has_workorders, mrp_production.py:95-99.
  test('a subcontracted MO has no workorders', () => {
    expect(hasWorkorders(7n, true)).toBe(false);
    expect(hasWorkorders(null, true)).toBe(true);
    expect(hasWorkorders(null, false)).toBe(false);
  });

  // action_split_subcontracting, mrp_production.py:133-147.
  test('splitting a subcontracting MO needs a lot and an open receipt', () => {
    expect(
      planSplitSubcontracting({
        lotProducingIds: [],
        hasSubcontractMove: true,
        moveState: 'assigned',
        allMoveLinesHaveLot: false,
      }),
    ).toEqual({ kind: 'user-error', code: 'missing-lot' });
    expect(
      planSplitSubcontracting({
        lotProducingIds: [1n],
        hasSubcontractMove: false,
        moveState: 'assigned',
        allMoveLinesHaveLot: false,
      }),
    ).toEqual({ kind: 'no-move' });
    expect(
      planSplitSubcontracting({
        lotProducingIds: [1n],
        hasSubcontractMove: true,
        moveState: 'done',
        allMoveLinesHaveLot: false,
      }),
    ).toEqual({ kind: 'user-error', code: 'already-received' });
    expect(
      planSplitSubcontracting({
        lotProducingIds: [1n],
        hasSubcontractMove: true,
        moveState: 'assigned',
        allMoveLinesHaveLot: true,
      }),
    ).toEqual({ kind: 'show-details', createLine: true });
    expect(
      planSplitSubcontracting({
        lotProducingIds: [1n],
        hasSubcontractMove: true,
        moveState: 'assigned',
        allMoveLinesHaveLot: false,
      }),
    ).toEqual({ kind: 'show-details', createLine: false });
  });

  // _compute_bom_product_ids, mrp_production.py:39-42.
  test('the BoM product ids are unique in first-seen order', () => {
    expect(computeBomProductIds([3n, 1n, 3n, 2n, 1n])).toEqual([3n, 1n, 2n]);
    expect(computeBomProductIds([])).toEqual([]);
  });

  // write hooks, mrp_production.py:76-113.
  test('the write hooks require the subcontracting context', () => {
    expect(shouldPropagateSubcontractQty(true, true)).toBe(true);
    expect(shouldPropagateSubcontractQty(true, false)).toBe(false);
    expect(shouldPropagateSubcontractQty(false, true)).toBe(false);
    expect(shouldSyncSubcontractReceipt(true, false, true)).toBe(true);
    expect(shouldSyncSubcontractReceipt(true, true, false)).toBe(true);
    expect(shouldSyncSubcontractReceipt(false, true, true)).toBe(false);
  });
});
