import { describe, expect, test } from 'bun:test';

import {
  buildCompareAlternativeLinesAction,
  buildCreateAlternativeAction,
  computeAlternativePoDomain,
  computeMergedAlternativeIds,
  planAlternativeConfirm,
  selectOpenAlternativeOrderIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_alternative/models/purchase.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/purchase_alternative/tests/test_purchase_alternative.py.

describe('planAlternativeConfirm (button_confirm, :31-46)', () => {
  const alternatives = [
    { id: 2, state: 'draft' },
    { id: 3, state: 'sent' },
    { id: 4, state: 'to approve' },
    { id: 5, state: 'purchase' },
    { id: 6, state: 'cancel' },
  ];

  // test_07 flow: confirming warns while an alternative RFQ is open.
  test('open alternatives open the warning wizard with defaults', () => {
    expect(
      planAlternativeConfirm({
        alternativeOrders: alternatives,
        ownIds: [1],
        skipAlternativeCheck: false,
      }),
    ).toEqual({
      name: 'What about the alternative Requests for Quotations?',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resModel: 'purchase.alternative.warning',
      target: 'new',
      context: { default_alternative_po_ids: [2, 3, 4], default_po_ids: [1] },
    });
  });

  test('a skipped check confirms without the wizard', () => {
    expect(
      planAlternativeConfirm({
        alternativeOrders: alternatives,
        ownIds: [1],
        skipAlternativeCheck: true,
      }),
    ).toBeNull();
  });

  test('no open alternative confirms without the wizard', () => {
    expect(
      planAlternativeConfirm({
        alternativeOrders: [{ id: 5, state: 'purchase' }],
        ownIds: [1],
        skipAlternativeCheck: false,
      }),
    ).toBeNull();
  });

  test('no alternative at all confirms without the wizard', () => {
    expect(
      planAlternativeConfirm({ alternativeOrders: [], ownIds: [1], skipAlternativeCheck: false }),
    ).toBeNull();
  });

  test('the order itself is never an alternative to warn about', () => {
    expect(
      planAlternativeConfirm({
        alternativeOrders: [{ id: 1, state: 'draft' }],
        ownIds: [1],
        skipAlternativeCheck: false,
      }),
    ).toBeNull();
  });
});

describe('selectOpenAlternativeOrderIds (button_confirm filter, :33-35)', () => {
  test('keeps only open states that are not confirmed already', () => {
    expect(
      selectOpenAlternativeOrderIds(
        [
          { id: 1, state: 'draft' },
          { id: 2, state: 'sent' },
          { id: 3, state: 'to approve' },
          { id: 4, state: 'purchase' },
        ],
        [9],
      ),
    ).toEqual([1, 2, 3]);
  });
});

describe('buildCreateAlternativeAction (action_create_alternative, :84-94)', () => {
  test('the wizard action defaults the origin PO', () => {
    expect(buildCreateAlternativeAction(7)).toEqual({
      name: 'Create alternative',
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resModel: 'purchase.alternative.create',
      viewRef: 'purchase_alternative.purchase_alternative_create_form',
      target: 'new',
      context: { default_origin_po_id: 7 },
    });
  });
});

describe('buildCompareAlternativeLinesAction (action_compare_alternative_lines, :96-111)', () => {
  test('the compare action spans the order and its alternatives', () => {
    const action = buildCompareAlternativeLinesAction({ orderId: 1, alternativeIds: [3, 1] });
    expect(action.name).toBe('Compare Order Lines');
    expect(action.viewMode).toBe('list');
    expect(action.resModel).toBe('purchase.order.line');
    expect(action.viewRef).toBe('purchase_alternative.purchase_order_line_view_compare_list');
    expect(action.domain).toEqual([
      ['order_id', 'in', [1, 3]],
      ['display_type', '=', false],
    ]);
    expect(action.context).toEqual({
      search_default_groupby_product: true,
      purchase_order_id: 1,
    });
  });
});

describe('computeMergedAlternativeIds (_merge_po_post_process, :165-169)', () => {
  // test_alternative_purchase_order_merge ends with four alternatives linked.
  test('the merged RFQ alternatives join the target alternatives once', () => {
    expect(computeMergedAlternativeIds([1, 2], [2, 3])).toEqual([1, 2, 3]);
    expect(computeMergedAlternativeIds([], [])).toEqual([]);
  });
});

describe('computeAlternativePoDomain (alternative_po_ids domain, :27-28)', () => {
  test('another order still in an open alternative state', () => {
    expect(computeAlternativePoDomain(5)).toEqual([
      ['id', '!=', 5],
      ['state', 'in', ['draft', 'sent', 'to approve']],
    ]);
  });
});
