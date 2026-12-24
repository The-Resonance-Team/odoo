import { describe, expect, test } from 'bun:test';

import { planSubcontractDetailsAction, productionMoveDate } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_picking.py and stock_move.py.

describe('subcontract details action', () => {
  // action_show_subcontract_details, stock_move.py:101-129 and stock_picking.py:72-99.
  test('several productions open a list, one opens a form, none is empty', () => {
    expect(planSubcontractDetailsAction([1n, 2n], false).kind).toBe('list');
    expect(planSubcontractDetailsAction([1n], false).kind).toBe('form');
    expect(planSubcontractDetailsAction([], false).kind).toBe('empty');
    expect(planSubcontractDetailsAction([1n], false).context).toEqual({ mrpSubcontracting: true });
    expect(planSubcontractDetailsAction([1n], true).context).toEqual({
      mrpSubcontracting: true,
      noBreadcrumbs: false,
    });
  });

  // _action_done, stock_picking.py:60-70.
  test('production moves are dated one second before the earliest move line', () => {
    expect(
      productionMoveDate({
        moveLineDates: [new Date('2024-01-10T00:00:05Z'), new Date('2024-01-10T00:00:03Z')],
        hasProductionMoves: true,
      }),
    ).toEqual(new Date('2024-01-10T00:00:02Z'));
    expect(productionMoveDate({ moveLineDates: [], hasProductionMoves: true })).toBeNull();
    expect(
      productionMoveDate({ moveLineDates: [new Date()], hasProductionMoves: false }),
    ).toBeNull();
  });
});
