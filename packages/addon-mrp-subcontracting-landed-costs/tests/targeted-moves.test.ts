import { describe, expect, test } from 'bun:test';

import { getTargetedMoveIds, type TargetedMove } from '@odoo/addon-mrp-subcontracting-landed-costs';

// Source: odoo-old/addons/mrp_subcontracting_landed_costs
// (Odoo 20 @ 67611077d3ee), models/stock_landed_cost.py:10-17.
function move(overrides: Partial<TargetedMove> = {}): TargetedMove {
  return { id: 1, isSubcontract: false, moveOrigIds: [], ...overrides };
}

describe('_get_targeted_move_ids (models/stock_landed_cost.py:10-17)', () => {
  test('a regular move is targeted itself', () => {
    expect(getTargetedMoveIds([move({ id: 7 })])).toEqual([7]);
  });

  test('a subcontract receipt is replaced by the moves it originates from', () => {
    expect(
      getTargetedMoveIds([move({ id: 5, isSubcontract: true, moveOrigIds: [11, 12] })]),
    ).toEqual([11, 12]);
  });

  test('a subcontract move without origin moves contributes nothing', () => {
    expect(getTargetedMoveIds([move({ id: 5, isSubcontract: true, moveOrigIds: [] })])).toEqual([]);
  });

  test('the OrderedSet keeps first-seen order and drops duplicates', () => {
    const moves = [
      move({ id: 1, isSubcontract: true, moveOrigIds: [10, 11] }),
      move({ id: 2 }),
      move({ id: 1, isSubcontract: true, moveOrigIds: [11, 12] }),
      move({ id: 2 }),
    ];
    expect(getTargetedMoveIds(moves)).toEqual([10, 11, 2, 12]);
  });

  test('receipts flow: one subcontract receipt targets one move, adding a regular one targets two', () => {
    // tests/test_subcontracting_landed_costs.py: the 99 equal split lands on
    // the single targeted move, then on two targeted moves at 49.5 each once
    // a regular receipt is added.
    const subcontractReceipt = move({ id: 100, isSubcontract: true, moveOrigIds: [42] });
    const regularReceipt = move({ id: 101 });
    expect(getTargetedMoveIds([subcontractReceipt])).toEqual([42]);
    expect(getTargetedMoveIds([subcontractReceipt, regularReceipt])).toEqual([42, 101]);
  });
});
