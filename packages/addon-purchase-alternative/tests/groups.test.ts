import { describe, expect, test } from 'bun:test';

import {
  planAlternativeLinkWrite,
  planOriginAlternativeCreate,
  planPurchaseGroupMerge,
  selectGroupsToUnlink,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_alternative/models/purchase.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/purchase_alternative/tests/test_purchase_alternative.py
// (test_08_purchases_multi_linkages, test_07_alternative_purchases_wizards).

describe('selectGroupsToUnlink (purchase.order.group.write, :14-18)', () => {
  // test_08 final step: the last group auto-deletes once one PO remains.
  test('a group with one or no order implodes', () => {
    expect(
      selectGroupsToUnlink([
        { id: 1, orderIds: [1, 2] },
        { id: 2, orderIds: [3] },
        { id: 3, orderIds: [] },
      ]),
    ).toEqual([2, 3]);
  });

  test('groups with several orders stay', () => {
    expect(selectGroupsToUnlink([{ id: 1, orderIds: [1, 2, 3] }])).toEqual([]);
  });
});

describe('planAlternativeLinkWrite (purchase.order.write, :66-73)', () => {
  // test_08: po_1.alternative_po_ids |= po_2 creates the first group.
  test('linking ungrouped orders creates one group with both', () => {
    expect(
      planAlternativeLinkWrite({ selfIds: [1], alternativeIds: [2], currentGroupId: null }),
    ).toEqual({ createGroupOrderIds: [1, 2], unlinkCurrentGroup: false });
  });

  test('linking several orders creates one group without duplicates', () => {
    expect(
      planAlternativeLinkWrite({ selfIds: [1], alternativeIds: [2, 1, 3], currentGroupId: null }),
    ).toEqual({ createGroupOrderIds: [1, 2, 3], unlinkCurrentGroup: false });
  });

  test('an already grouped order is not regrouped', () => {
    expect(
      planAlternativeLinkWrite({ selfIds: [1], alternativeIds: [2], currentGroupId: 7 }),
    ).toEqual({ createGroupOrderIds: null, unlinkCurrentGroup: false });
  });

  test('a group left with at most itself is unlinked', () => {
    expect(
      planAlternativeLinkWrite({ selfIds: [1], alternativeIds: [1], currentGroupId: 7 }),
    ).toEqual({ createGroupOrderIds: null, unlinkCurrentGroup: true });
  });

  test('no alternatives is a no-op', () => {
    expect(
      planAlternativeLinkWrite({ selfIds: [1], alternativeIds: [], currentGroupId: null }),
    ).toEqual({ createGroupOrderIds: null, unlinkCurrentGroup: false });
  });
});

describe('planPurchaseGroupMerge (purchase.order.write, :74-82)', () => {
  // test_08: po_5 (in the 3,4,5 group) links to po_1 (in the 1,2,5 group):
  // the old group is unlinked and its remaining orders join the target.
  test('moves the remaining orders of the old group into the target', () => {
    expect(
      planPurchaseGroupMerge({
        originalGroup: { id: 2, orderIds: [3, 4, 5] },
        targetGroup: { id: 1, orderIds: [1, 2, 5] },
      }),
    ).toEqual({ unlinkedGroupIds: [2], unionOrderIds: [3, 4] });
  });

  test('the same group merges nothing', () => {
    expect(
      planPurchaseGroupMerge({
        originalGroup: { id: 1, orderIds: [1, 2] },
        targetGroup: { id: 1, orderIds: [1, 2] },
      }),
    ).toEqual({ unlinkedGroupIds: [], unionOrderIds: [] });
  });

  test('no original group merges nothing', () => {
    expect(
      planPurchaseGroupMerge({
        originalGroup: null,
        targetGroup: { id: 1, orderIds: [1, 2] },
      }),
    ).toEqual({ unlinkedGroupIds: [], unionOrderIds: [] });
  });
});

describe('planOriginAlternativeCreate (purchase.order.create, :48-58)', () => {
  // test_07: the first alternative creates the group, the second joins it.
  test('the first alternative creates a group with the origin', () => {
    expect(
      planOriginAlternativeCreate({
        originPoIds: [1],
        originGroupOrderIds: null,
        newPoIds: [2],
      }),
    ).toEqual({ createGroupOrderIds: [1, 2], unionGroupOrderIds: [] });
  });

  test('a later alternative joins the origin group', () => {
    expect(
      planOriginAlternativeCreate({
        originPoIds: [1],
        originGroupOrderIds: [1, 2],
        newPoIds: [3],
      }),
    ).toEqual({ createGroupOrderIds: null, unionGroupOrderIds: [3] });
  });
});
