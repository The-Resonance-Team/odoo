// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
// and odoo-old/addons/stock/models/product.py (_adjust_uom_quantities).
// The received-quantity cases follow purchase_stock/tests/test_create_picking.py
// (:68, :272, :464, :611, :778-789, :896-925) and test_purchase_order_process.py
// (:132, :152); the rest are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  computeForecastedIssue,
  computeQtyReceived,
  computeQtyReceivedMethod,
  decideDatePlannedUpdate,
  selectPoLineMoves,
  updateMoveDates,
} from '../index';

import type { ReceivedMove } from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });
const unit = uom(1n, 1);
const dozen = uom(2n, 12);

describe('computeQtyReceivedMethod (_compute_qty_received_method, purchase_order_line.py:39-43)', () => {
  test('a consumable product line receives through stock moves', () => {
    expect(
      computeQtyReceivedMethod([{ productType: 'consu', qtyReceivedMethod: 'manual' }]),
    ).toEqual([{ productType: 'consu', qtyReceivedMethod: 'stock_moves' }]);
  });

  test('a storable product or display line is untouched', () => {
    const lines = [
      { productType: 'product', qtyReceivedMethod: 'manual' },
      { productType: 'consu', qtyReceivedMethod: 'manual', displayType: 'line_note' },
    ];
    expect(computeQtyReceivedMethod(lines)).toEqual(lines);
  });
});

describe('selectPoLineMoves (_get_po_line_moves, purchase_order_line.py:45-51)', () => {
  const moves = [
    { id: 1n, productId: 10n, date: new Date('2026-01-10T12:00:00Z') },
    { id: 2n, productId: 20n, date: new Date('2026-01-10T12:00:00Z') },
    { id: 3n, productId: 10n, date: new Date('2026-02-10T12:00:00Z') },
  ];

  test('only the moves of the line product are kept', () => {
    expect(selectPoLineMoves(moves, 10n).map((move) => move.id)).toEqual([1n, 3n]);
  });

  test('an accrual date keeps the moves up to that day', () => {
    // test_purchase_stock_accrued_entries.py uses an accrual entry date.
    expect(
      selectPoLineMoves(moves, 10n, new Date('2026-01-31T00:00:00Z')).map((move) => move.id),
    ).toEqual([1n]);
  });

  test('the accrual day is the user-local day of the move', () => {
    expect(
      selectPoLineMoves(
        moves,
        10n,
        new Date('2026-01-10T00:00:00Z'),
        (moveDate) => new Date(moveDate.getTime() - 12 * 60 * 60 * 1000),
      ).map((move) => move.id),
    ).toEqual([1n]);
  });
});

const move = (overrides: Partial<ReceivedMove> = {}): ReceivedMove => ({
  state: 'done',
  quantity: 5,
  uom: unit,
  isPurchaseReturn: false,
  originReturnedMoveId: null,
  toRefund: false,
  shouldCountForQuantityReceived: true,
  ...overrides,
});

describe('computeQtyReceived (_prepare_qty_received, purchase_order_line.py:61-87)', () => {
  const input = (moves: readonly ReceivedMove[], lineUom = unit) => ({
    moves,
    lineUom,
    digits: 2,
  });

  test('done incoming moves add up, in the line UoM', () => {
    // test_purchase_order_process.py:132-152: received quantities follow the picking.
    expect(computeQtyReceived(input([move(), move({ quantity: 3 })]))).toBe(8);
    expect(computeQtyReceived(input([move({ quantity: 1, uom: dozen })], unit))).toBe(12);
  });

  test('an open move does not count', () => {
    expect(computeQtyReceived(input([move({ state: 'assigned' })]))).toBe(0);
  });

  test('a refunded purchase return is deducted', () => {
    // test_create_picking.py:896-925: changing the receipt return type updates qty_received.
    expect(
      computeQtyReceived(
        input([move({ isPurchaseReturn: true, originReturnedMoveId: 4n, toRefund: true })]),
      ),
    ).toBe(-5);
  });

  test('a purchase return without origin is deducted', () => {
    expect(computeQtyReceived(input([move({ isPurchaseReturn: true })]))).toBe(-5);
  });

  test('a purchase return that is not refunded is ignored', () => {
    expect(
      computeQtyReceived(
        input([move({ isPurchaseReturn: true, originReturnedMoveId: 4n, toRefund: false })]),
      ),
    ).toBe(0);
  });

  test('a dropship returned to stock is ignored', () => {
    expect(
      computeQtyReceived(
        input([
          move({
            originReturnedMoveId: 4n,
            originReturnedIsDropshipped: true,
            originReturnedIsDropshippedReturned: false,
          }),
        ]),
      ),
    ).toBe(0);
  });

  test('a move that should not count is ignored', () => {
    expect(computeQtyReceived(input([move({ shouldCountForQuantityReceived: false })]))).toBe(0);
  });

  test('a returned move of a purchase return that is not a refund is ignored', () => {
    expect(
      computeQtyReceived(
        input([
          move({
            originReturnedMoveId: 4n,
            originReturnedIsPurchaseReturn: true,
            toRefund: false,
          }),
        ]),
      ),
    ).toBe(0);
  });
});

describe('computeForecastedIssue (_compute_forecasted_issue, purchase_order_line.py:89-99)', () => {
  test('no product never forecasts an issue', () => {
    expect(
      computeForecastedIssue({
        hasProduct: false,
        state: 'purchase',
        productUomQty: 10,
        virtualAvailable: -10,
      }),
    ).toBe(false);
  });

  test('a negative forecast is an issue', () => {
    expect(
      computeForecastedIssue({
        hasProduct: true,
        state: 'purchase',
        productUomQty: 10,
        virtualAvailable: -1,
      }),
    ).toBe(true);
  });

  test('a draft line adds its own quantity to the forecast', () => {
    expect(
      computeForecastedIssue({
        hasProduct: true,
        state: 'draft',
        productUomQty: 10,
        virtualAvailable: -1,
      }),
    ).toBe(false);
  });
});

describe('decideDatePlannedUpdate (_update_date_planned, purchase_order_line.py:466-472)', () => {
  test('no move updates the line only', () => {
    expect(decideDatePlannedUpdate({ moveStates: [] })).toEqual({
      updateLine: true,
      updateMoves: false,
    });
  });

  test('an open move updates the line and the moves', () => {
    expect(decideDatePlannedUpdate({ moveStates: ['done', 'assigned'] })).toEqual({
      updateLine: true,
      updateMoves: true,
    });
  });

  test('only closed moves update nothing', () => {
    expect(decideDatePlannedUpdate({ moveStates: ['done', 'cancel'] })).toEqual({
      updateLine: false,
      updateMoves: false,
    });
  });
});

describe('updateMoveDates (_update_move_dates, purchase_order_line.py:171-185)', () => {
  const dateMove = (overrides: Record<string, unknown> = {}) => ({
    state: 'assigned',
    pickingTypeCode: 'incoming',
    date: null,
    dateDeadline: null,
    ...overrides,
  });
  const planned = new Date('2026-02-01T10:00:00Z');
  const promised = new Date('2026-02-03T10:00:00Z');

  test('no planned or promised date changes nothing', () => {
    expect(updateMoveDates([dateMove()], null, null)).toEqual([
      { move: dateMove(), changed: false },
    ]);
  });

  test('an incoming receipt takes the planned date as schedule date', () => {
    expect(updateMoveDates([dateMove()], planned, null)).toEqual([
      { move: dateMove({ date: planned }), changed: true },
    ]);
  });

  test('a non-incoming move takes the planned date as deadline', () => {
    expect(updateMoveDates([dateMove({ pickingTypeCode: 'internal' })], planned, null)).toEqual([
      { move: dateMove({ pickingTypeCode: 'internal', dateDeadline: planned }), changed: true },
    ]);
  });

  test('the promised date only updates the incoming deadline', () => {
    expect(updateMoveDates([dateMove()], null, promised)).toEqual([
      { move: dateMove({ dateDeadline: promised }), changed: true },
    ]);
    expect(updateMoveDates([dateMove({ pickingTypeCode: 'internal' })], null, promised)).toEqual([
      { move: dateMove({ pickingTypeCode: 'internal' }), changed: false },
    ]);
  });

  test('closed moves are left alone', () => {
    for (const state of ['done', 'cancel']) {
      expect(updateMoveDates([dateMove({ state })], planned, promised)).toEqual([
        { move: dateMove({ state }), changed: false },
      ]);
    }
  });
});
