import { describe, expect, test } from 'bun:test';

import {
  computeHasTracking,
  computeMoveType,
  computePickingState,
  computeScheduledDate,
  getRelevantStateAmongMoves,
  shouldBypassReservation,
} from '../index';
import type { MoveState, StateMove } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_picking.py and
// stock_move.py unless a test cites an Odoo test file.

const move = (overrides: Partial<StateMove> & { state: MoveState }): StateMove => ({
  pickingId: 1n,
  productUomQty: 0,
  procureMethod: 'make_to_stock',
  isScrap: false,
  ...overrides,
});

describe('computeHasTracking', () => {
  // _compute_has_tracking, stock_picking.py:223-225.
  test('no move means no tracking', () => {
    expect(computeHasTracking([])).toBe(false);
  });

  test('a lot or serial product tracks', () => {
    expect(computeHasTracking([{ productTracking: 'lot' }])).toBe(true);
    expect(computeHasTracking([{ productTracking: 'none' }, { productTracking: 'serial' }])).toBe(
      true,
    );
  });

  test('a move without product does not track', () => {
    expect(computeHasTracking([{ productTracking: null }])).toBe(false);
  });
});

describe('computeMoveType', () => {
  // _compute_move_type, stock_picking.py:228-230.
  test('the picking takes its picking type move type', () => {
    expect(computeMoveType({ moveType: 'one' })).toBe('one');
    expect(computeMoveType({ moveType: 'direct' })).toBe('direct');
  });
});

describe('shouldBypassReservation', () => {
  // should_bypass_reservation, stock_location.py:406-408.
  test('virtual usages bypass reservation', () => {
    for (const usage of ['supplier', 'customer', 'inventory', 'production']) {
      expect(shouldBypassReservation(usage)).toBe(true);
    }
  });

  test('internal and view locations reserve', () => {
    expect(shouldBypassReservation('internal')).toBe(false);
    expect(shouldBypassReservation('view')).toBe(false);
  });
});

describe('getRelevantStateAmongMoves', () => {
  // _get_relevant_state_among_moves, stock_move.py:1482-1522.
  test('no pending move is assigned', () => {
    expect(getRelevantStateAmongMoves([], 'direct')).toBe('assigned');
    expect(
      getRelevantStateAmongMoves([move({ state: 'done' }), move({ state: 'cancel' })], 'direct'),
    ).toBe('assigned');
  });

  test('an assigned move with no demand is not pending', () => {
    expect(getRelevantStateAmongMoves([move({ state: 'assigned' })], 'direct')).toBe('assigned');
  });

  test('deliver-all-at-once with no demand is assigned', () => {
    expect(getRelevantStateAmongMoves([move({ state: 'confirmed' })], 'one')).toBe('assigned');
  });

  test('deliver-all-at-once reports confirmed for confirmed and partial moves', () => {
    expect(
      getRelevantStateAmongMoves([move({ state: 'confirmed', productUomQty: 2 })], 'one'),
    ).toBe('confirmed');
    expect(
      getRelevantStateAmongMoves([move({ state: 'partially_available', productUomQty: 2 })], 'one'),
    ).toBe('confirmed');
  });

  test('deliver-all-at-once reports the first state otherwise', () => {
    expect(getRelevantStateAmongMoves([move({ state: 'waiting', productUomQty: 2 })], 'one')).toBe(
      'waiting',
    );
  });

  test('as-soon-as-possible is partially available when a less important move is assigned', () => {
    // confirmed sorts before assigned, so the assigned move is not first.
    expect(
      getRelevantStateAmongMoves(
        [
          move({ state: 'assigned', productUomQty: 1 }),
          move({ state: 'confirmed', productUomQty: 1 }),
        ],
        'direct',
      ),
    ).toBe('partially_available');
  });

  test('as-soon-as-possible reports the last move state', () => {
    expect(
      getRelevantStateAmongMoves(
        [
          move({ state: 'waiting', productUomQty: 1 }),
          move({ state: 'confirmed', productUomQty: 5 }),
        ],
        'direct',
      ),
    ).toBe('waiting');
  });

  test('a zero-demand confirmed last move is assigned', () => {
    expect(getRelevantStateAmongMoves([move({ state: 'confirmed' })], 'direct')).toBe('assigned');
  });
});

describe('computePickingState', () => {
  // _compute_state, stock_picking.py:330-376.
  const picking = {
    id: 1n,
    moveType: 'direct',
    locationUsage: 'internal',
    moves: [] as StateMove[],
  };

  test('a picking without moves is draft', () => {
    expect(computePickingState(picking)).toBe('draft');
  });

  test('moves of another picking are ignored', () => {
    expect(
      computePickingState({ ...picking, moves: [move({ state: 'assigned', pickingId: 2n })] }),
    ).toBe('draft');
  });

  test('any draft move makes the picking draft', () => {
    expect(
      computePickingState({
        ...picking,
        moves: [move({ state: 'done' }), move({ state: 'draft' })],
      }),
    ).toBe('draft');
  });

  test('all moves cancelled is cancel', () => {
    expect(computePickingState({ ...picking, moves: [move({ state: 'cancel' })] })).toBe('cancel');
  });

  test('all cancelled or done with a scrapped done and a real cancel is cancel', () => {
    expect(
      computePickingState({
        ...picking,
        moves: [move({ state: 'done', isScrap: true }), move({ state: 'cancel', isScrap: false })],
      }),
    ).toBe('cancel');
  });

  test('all cancelled or done with scrapped cancels is done', () => {
    expect(
      computePickingState({
        ...picking,
        moves: [move({ state: 'done', isScrap: true }), move({ state: 'cancel', isScrap: true })],
      }),
    ).toBe('done');
  });

  test('a non-scrap done move keeps done', () => {
    expect(
      computePickingState({
        ...picking,
        moves: [move({ state: 'done', isScrap: false }), move({ state: 'cancel' })],
      }),
    ).toBe('done');
  });

  test('a bypassing location with only make-to-stock moves is assigned', () => {
    expect(
      computePickingState({
        ...picking,
        locationUsage: 'supplier',
        moves: [move({ state: 'confirmed', productUomQty: 3 })],
      }),
    ).toBe('assigned');
  });

  test('a make-to-order move skips the bypass shortcut', () => {
    expect(
      computePickingState({
        ...picking,
        locationUsage: 'supplier',
        moves: [move({ state: 'confirmed', productUomQty: 3, procureMethod: 'make_to_order' })],
      }),
    ).toBe('confirmed');
  });

  test('a partially available relevant state reports assigned', () => {
    expect(
      computePickingState({
        ...picking,
        moves: [
          move({ state: 'confirmed', productUomQty: 1 }),
          move({ state: 'assigned', productUomQty: 1 }),
        ],
      }),
    ).toBe('assigned');
  });

  test('the relevant move state is kept otherwise', () => {
    expect(
      computePickingState({ ...picking, moves: [move({ state: 'waiting', productUomQty: 1 })] }),
    ).toBe('waiting');
  });

  test('a picking with stock reserved is assigned, like test_move.py:5330-5373', () => {
    expect(
      computePickingState({ ...picking, moves: [move({ state: 'assigned', productUomQty: 10 })] }),
    ).toBe('assigned');
  });
});

describe('computeScheduledDate', () => {
  // _compute_scheduled_date, stock_picking.py:379-388. Odoo case:
  // test_move.py:6286-6315 (the earliest pending move date wins).
  const now = new Date('2026-01-15T10:00:00Z');
  const day5 = new Date('2026-01-05T10:00:00Z');
  const day10 = new Date('2026-01-10T10:00:00Z');

  test('an unsaved picking is skipped', () => {
    expect(
      computeScheduledDate({
        id: null,
        moveType: 'direct',
        scheduledDate: day10,
        now,
        moveDates: [day5],
      }),
    ).toBe(day10);
  });

  test('a direct picking takes the earliest pending move date', () => {
    expect(
      computeScheduledDate({
        id: 1n,
        moveType: 'direct',
        scheduledDate: null,
        now,
        moveDates: [day10, day5],
      }),
    ).toEqual(day5);
  });

  test('a deliver-all-at-once picking takes the latest pending move date', () => {
    expect(
      computeScheduledDate({
        id: 1n,
        moveType: 'one',
        scheduledDate: null,
        now,
        moveDates: [day10, day5],
      }),
    ).toEqual(day10);
  });

  test('without pending moves the current date is kept', () => {
    expect(
      computeScheduledDate({ id: 1n, moveType: 'direct', scheduledDate: day5, now, moveDates: [] }),
    ).toBe(day5);
  });

  test('without pending moves and no current date, now is used', () => {
    expect(
      computeScheduledDate({ id: 1n, moveType: 'direct', scheduledDate: null, now, moveDates: [] }),
    ).toBe(now);
  });
});
