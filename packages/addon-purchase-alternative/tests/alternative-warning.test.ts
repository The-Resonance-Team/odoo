import { describe, expect, test } from 'bun:test';

import {
  planCancelAlternatives,
  planKeepAlternatives,
  selectAlternativeOrderIdsToCancel,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/purchase_alternative/wizard/purchase_alternative_warning.py
// (pinned 67611077d3ee), lines cited per describe. purchase_alternative's
// Odoo tests do not exercise the warning wizard's cancel branch.

describe('selectAlternativeOrderIdsToCancel (action_cancel_alternatives, :16-19)', () => {
  test('keeps open alternatives that are not being confirmed', () => {
    expect(
      selectAlternativeOrderIdsToCancel(
        [
          { id: 1, state: 'draft' },
          { id: 2, state: 'purchase' },
          { id: 3, state: 'sent' },
          { id: 4, state: 'to approve' },
        ],
        [3],
      ),
    ).toEqual([1, 4]);
  });

  test('no alternative cancels nothing', () => {
    expect(selectAlternativeOrderIdsToCancel([], [1])).toEqual([]);
  });
});

describe('warning plans (:13-22)', () => {
  test('keeping the alternatives confirms every PO and skips the check', () => {
    expect(planKeepAlternatives([1, 2])).toEqual({
      confirmPoIds: [1, 2],
      cancelPoIds: [],
      context: { skip_alternative_check: true },
    });
  });

  test('cancelling confirms the POs and cancels the open alternatives', () => {
    expect(
      planCancelAlternatives({
        alternatives: [
          { id: 2, state: 'draft' },
          { id: 3, state: 'purchase' },
          { id: 4, state: 'sent' },
        ],
        poIds: [1, 4],
      }),
    ).toEqual({
      confirmPoIds: [1, 4],
      cancelPoIds: [2],
      context: { skip_alternative_check: true },
    });
  });
});
