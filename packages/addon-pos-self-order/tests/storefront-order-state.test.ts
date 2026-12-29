import { describe, expect, test } from 'bun:test';

import {
  applyOrderSerializeOverrides,
  computeLineChanges,
  computeOrderChanges,
  getDisplayPriceWithQty,
  getOrderHistoryRecords,
  getOrderHistoryStateLabel,
  getNameAndDescription,
  getPendingQtyDelta,
  getUnsentLines,
  isDeliveryLine,
  isLotTracked,
  isOrderAvailable,
  isTakeawayOrder,
  recomputeLineChanges,
} from '../storefront';
import type { OrderLineState } from '../storefront';

describe('order/line change tracking and order state', () => {
  // Sources: pos_order.test.js, pos_order_line.test.js, order_history_page.test.js.
  test('line changes use pending qty delta and baseline snapshots', () => {
    const line = {
      uuid: 'l1',
      qty: 2,
      customer_note: 'no onions',
      attribute_value_ids: [{ id: 2 }, { id: 1 }],
      custom_attribute_value_ids: [{ id: 5 }],
      isTipLine: false,
    };
    expect(getPendingQtyDelta(2, undefined)).toBe(0);
    expect(getPendingQtyDelta(2, { qty: 2 })).toBe(0);
    expect(getPendingQtyDelta(4, { qty: 2 })).toBe(2);
    const snapshot = computeLineChanges(line, undefined);
    expect(snapshot).toEqual({
      qty: 2,
      customer_note: 'no onions',
      attribute_value_ids: '[1,2]',
      custom_attribute_value_ids: '[5]',
    });
    const same = computeLineChanges(line, snapshot as never) as {
      qty: number | false;
      customer_note: string | false;
      attribute_value_ids: string | false;
    };
    expect(same.qty).toBe(false);
    expect(same.customer_note).toBe(false);
    expect(same.attribute_value_ids).toBe(false);
    expect(computeLineChanges({ ...line, qty: 3 }, snapshot as never)).toMatchObject({ qty: 1 });
    expect(
      computeLineChanges({ ...line, customer_note: 'other' }, snapshot as never),
    ).toMatchObject({ customer_note: 'no onions' });
  });

  test('unsent lines, order changes and recomputeChanges follow the model', () => {
    const line1: OrderLineState = {
      uuid: 'a',
      qty: 1,
      customer_note: false,
      attribute_value_ids: [],
      custom_attribute_value_ids: [],
      isTipLine: false,
      isSynced: true,
    };
    const line2 = { ...line1, uuid: 'b', qty: 2 };
    const tip = { ...line1, uuid: 'tip', isTipLine: true, qty: 1 };
    expect(getUnsentLines([line1, line2, tip], {})).toHaveLength(2);
    const recomputed = recomputeLineChanges([line1, line2], {});
    expect(getUnsentLines([line1, line2, tip], recomputed)).toHaveLength(0);
    expect(Object.keys(recomputed)).toEqual(['a', 'b']);
    expect(computeOrderChanges([line1, line2, tip], recomputed)).toEqual({});
    line2.qty = 3;
    expect(getUnsentLines([line1, line2], recomputed).map((line) => line.uuid)).toEqual(['b']);
    expect(computeOrderChanges([line1, line2, tip], recomputed).b!.qty).toBe(1);
    const removed = recomputeLineChanges([line1], recomputed);
    expect(Object.keys(removed)).toEqual(['a']);
  });

  test('takeaway, serialization, delivery line and display price', () => {
    expect(isTakeawayOrder({ presetServiceAt: 'counter', usePresets: true })).toBe(true);
    expect(isTakeawayOrder({ presetServiceAt: 'table', usePresets: true })).toBe(false);
    expect(isTakeawayOrder({ presetServiceAt: undefined, usePresets: false })).toBe(false);
    expect(
      applyOrderSerializeOverrides(
        { id: 1, mobile: 'existing' },
        {
          mobile: 'new',
          email: 'a@b',
          rawPartnerId: null,
        },
      ),
    ).toEqual({ id: 1, mobile: 'existing', email: 'a@b', partner_id: false });
    expect(isDeliveryLine(5, 5)).toBe(true);
    expect(isDeliveryLine(5, 6)).toBe(false);
    expect(isDeliveryLine(5, false)).toBe(false);
    expect(isLotTracked()).toBe(false);
    expect(getDisplayPriceWithQty({ total_included: 345, total_excluded: 300 }, 'subtotal')).toBe(
      300,
    );
    expect(getDisplayPriceWithQty({ total_included: 345, total_excluded: 300 }, 'total')).toBe(345);
  });

  test('order availability and order history helpers', () => {
    const base = { state: 'draft', amountTotal: 5, mode: 'kiosk', activeSlot: 'default' };
    expect(isOrderAvailable(base)).toBe(true);
    expect(isOrderAvailable({ ...base, state: 'paid', amountTotal: 0, mode: 'kiosk' })).toBe(true);
    expect(isOrderAvailable({ ...base, state: 'paid', amountTotal: 5, mode: 'kiosk' })).toBe(false);
    expect(
      isOrderAvailable({
        ...base,
        state: 'paid',
        amountTotal: 5,
        mode: 'mobile',
        activeSlot: 'confirmation',
      }),
    ).toBe(true);
    expect(isOrderAvailable({ ...base, state: 'cancel' })).toBe(false);
    const orders = [
      { id: 1, accessToken: 'a' },
      { id: 3, accessToken: null },
      { id: 2, accessToken: 'b' },
    ];
    expect(getOrderHistoryRecords(orders).map((order) => order.id)).toEqual([2, 1]);
    expect(getOrderHistoryStateLabel('draft')).toBe('Current');
    expect(getOrderHistoryStateLabel('paid')).toBe('paid');
    expect(getNameAndDescription('TEST')).toEqual({ productName: 'TEST', attributes: '' });
    expect(getNameAndDescription('Pizza (Large)')).toEqual({
      productName: 'Pizza',
      attributes: 'Large',
    });
  });
});
