// Odoo 20 source: odoo-old/addons/pos_sale_stock/models/pos_order_line.py.
// Odoo cases: pos_sale_stock/tests/test_pos_sale_flow.py (settled and partially
// delivered orders).
import { describe, expect, test } from 'bun:test';

import { computePosLinesQtyDelivered, computeQtyToMove, selectCancellableMoveIds } from '../index';

const productUom = { id: 1n, factor: 1 };
const saleLineUom = { id: 2n, factor: 1 };

describe('computeQtyToMove (_get_qty_to_move, pos_order_line.py:9-15)', () => {
  const base = {
    qty: 5,
    hasSaleLine: true,
    saleLineQtyLeft: 3,
    saleLineUom,
    productUom,
    fallbackQty: 5,
  };

  test('only ships what the sale order still owes', () => {
    // test_settle_partially_delivered_order_only_ships_the_remainder (test_pos_sale_flow.py:118).
    expect(computeQtyToMove(base)).toBe(3);
  });

  test('a fully delivered sale order ships nothing', () => {
    // test_settle_fully_delivered_order_ships_nothing (test_pos_sale_flow.py:133).
    expect(computeQtyToMove({ ...base, saleLineQtyLeft: 0 })).toBe(0);
  });

  test('without a sale line or with a negative qty the super quantity is kept', () => {
    expect(computeQtyToMove({ ...base, hasSaleLine: false })).toBe(5);
    expect(computeQtyToMove({ ...base, qty: -1, fallbackQty: -1 })).toBe(-1);
  });

  test('the remainder is converted from the sale line UoM without rounding', () => {
    expect(computeQtyToMove({ ...base, qty: 10, saleLineUom: { id: 2n, factor: 2 } })).toBe(6);
  });

  test('a negative converted remainder is clamped to zero', () => {
    expect(computeQtyToMove({ ...base, saleLineQtyLeft: -3 })).toBe(0);
  });
});

describe('computePosLinesQtyDelivered (_compute_qty_delivered, pos_order_line.py:17-49)', () => {
  const line = {
    lineId: 1n,
    productId: 10n,
    productType: 'consu',
    qty: 5,
    qtyToMove: 5,
    baseQtyDelivered: 0,
  };
  const order = {
    orderState: 'paid',
    shippingDate: null as Date | null,
    hasDoneOutgoingPicking: true,
    moves: [{ productId: 10n, state: 'done', quantity: 6 }],
    lines: [line],
  };

  test('an order that is not paid or done keeps the super quantity', () => {
    expect(
      computePosLinesQtyDelivered([
        { ...order, orderState: 'draft', lines: [{ ...line, baseQtyDelivered: 2 }] },
      ]),
    ).toEqual([{ lineId: 1n, qtyDelivered: 2 }]);
  });

  test('without a done outgoing picking every line is zero', () => {
    expect(computePosLinesQtyDelivered([{ ...order, hasDoneOutgoingPicking: false }])).toEqual([
      { lineId: 1n, qtyDelivered: 0 },
    ]);
  });

  test('without shipping date the line counts its qty to move', () => {
    expect(computePosLinesQtyDelivered([order])).toEqual([{ lineId: 1n, qtyDelivered: 5 }]);
  });

  test('with shipping date a non-consu line counts zero', () => {
    expect(
      computePosLinesQtyDelivered([
        {
          ...order,
          shippingDate: new Date('2026-01-01T00:00:00Z'),
          lines: [{ ...line, productType: 'service' }],
        },
      ]),
    ).toEqual([{ lineId: 1n, qtyDelivered: 0 }]);
  });

  test('with shipping date the done move quantities are shared per product', () => {
    expect(
      computePosLinesQtyDelivered([
        {
          ...order,
          shippingDate: new Date('2026-01-01T00:00:00Z'),
          lines: [
            { ...line, lineId: 1n, qty: 5 },
            { ...line, lineId: 2n, qty: 3 },
          ],
        },
      ]),
    ).toEqual([
      { lineId: 1n, qtyDelivered: 5 },
      { lineId: 2n, qtyDelivered: 1 },
    ]);
  });

  test('moves of another product or in another state are ignored', () => {
    expect(
      computePosLinesQtyDelivered([
        {
          ...order,
          shippingDate: new Date('2026-01-01T00:00:00Z'),
          moves: [
            { productId: 10n, state: 'done', quantity: 2 },
            { productId: 11n, state: 'done', quantity: 100 },
            { productId: 10n, state: 'assigned', quantity: 100 },
          ],
        },
      ]),
    ).toEqual([{ lineId: 1n, qtyDelivered: 2 }]);
  });

  test('a zero remainder is falsy and falls back to the move total', () => {
    // Odoo reads the dict with get(id, False); 0 is falsy, like in Python.
    expect(
      computePosLinesQtyDelivered([
        {
          ...order,
          shippingDate: new Date('2026-01-01T00:00:00Z'),
          moves: [{ productId: 10n, state: 'done', quantity: 2 }],
          lines: [
            { ...line, lineId: 1n, qty: 2 },
            { ...line, lineId: 2n, qty: 2 },
          ],
        },
      ]),
    ).toEqual([
      { lineId: 1n, qtyDelivered: 2 },
      { lineId: 2n, qtyDelivered: 2 },
    ]);
  });

  test('the remainder map is shared across orders', () => {
    expect(
      computePosLinesQtyDelivered([
        { ...order, shippingDate: new Date('2026-01-01T00:00:00Z') },
        {
          ...order,
          shippingDate: new Date('2026-01-01T00:00:00Z'),
          lines: [{ ...line, lineId: 2n, qty: 3 }],
        },
      ]),
    ).toEqual([
      { lineId: 1n, qtyDelivered: 5 },
      { lineId: 2n, qtyDelivered: 1 },
    ]);
  });
});

describe('selectCancellableMoveIds (_launch_stock_rule_from_pos_order_lines, pos_order_line.py:51-55)', () => {
  test('done and cancelled moves are kept, the others are cancelled', () => {
    expect(
      selectCancellableMoveIds([
        { id: 1n, state: 'done' },
        { id: 2n, state: 'assigned' },
        { id: 3n, state: 'cancel' },
        { id: 4n, state: 'confirmed' },
      ]),
    ).toEqual([2n, 4n]);
  });
});
