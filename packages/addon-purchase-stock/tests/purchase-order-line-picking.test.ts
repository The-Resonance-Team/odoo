// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
// (:187-225). The cases are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import { selectPickingForLine } from '../index';

import type { PickingSelectionInput } from '../index';

describe('selectPickingForLine (_create_or_update_picking, purchase_order_line.py:187-225)', () => {
  const picking = (
    pickingId: bigint,
    overrides: Partial<{ state: 'assigned' | 'done' | 'cancel'; locationDestUsage: string }> = {},
  ) => ({
    pickingId,
    state: 'assigned' as const,
    locationDestUsage: 'internal',
    ...overrides,
  });
  const input = (overrides: Partial<PickingSelectionInput> = {}): PickingSelectionInput => ({
    productQty: 10,
    qtyReceived: 0,
    previousQty: 0,
    linePickings: [],
    orderPickings: [],
    ...overrides,
  });

  test('the line receipt is preferred, then the order receipt', () => {
    expect(
      selectPickingForLine(input({ linePickings: [picking(1n)], orderPickings: [picking(2n)] })),
    ).toEqual({ pickingId: 1n, diffQty: 10, skip: false });
    expect(selectPickingForLine(input({ orderPickings: [picking(2n)] }))).toEqual({
      pickingId: 2n,
      diffQty: 10,
      skip: false,
    });
  });

  test('a done or cancelled picking is not usable', () => {
    expect(
      selectPickingForLine(input({ linePickings: [picking(1n, { state: 'done' })] })).pickingId,
    ).toBeNull();
  });

  test('a negative difference falls back to the last outgoing picking', () => {
    expect(
      selectPickingForLine(
        input({
          productQty: 2,
          previousQty: 5,
          linePickings: [
            picking(1n, { locationDestUsage: 'supplier' }),
            picking(2n, { locationDestUsage: 'supplier' }),
          ],
        }),
      ).pickingId,
    ).toBe(2n);
  });

  test('a positive quantity not above what was received without picking creates no move', () => {
    expect(selectPickingForLine(input({ productQty: 10, qtyReceived: 0 })).skip).toBe(false);
    expect(selectPickingForLine(input({ productQty: 10, qtyReceived: 10 })).skip).toBe(true);
  });
});
