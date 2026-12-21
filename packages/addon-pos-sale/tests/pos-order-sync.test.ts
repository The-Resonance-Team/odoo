// Odoo 20 source: odoo-old/addons/pos_sale/models/pos_order.py:72-119
// (sync_from_ui), plus tests/test_pos_sale_flow.py:test_downpayment_refund.
import { describe, expect, test } from 'bun:test';

import {
  collectUsedPosLineIds,
  computeRefundedDownpaymentPriceUnit,
  groupDownpaymentLines,
  planDownpaymentRefundWrites,
  splitDownpaymentLines,
} from '../index';

import type { SyncedPosLine } from '../index';

function posLine(overrides: Partial<SyncedPosLine> & { id: number }): SyncedPosLine {
  return {
    productId: null,
    saleOrderOriginId: null,
    saleOrderLineId: null,
    refundedOrderlineId: null,
    priceUnit: 0,
    ...overrides,
  };
}

describe('collectUsedPosLineIds (used_pos_lines, :80-81)', () => {
  test('the origin sale order lines POS lines are unioned', () => {
    expect(
      collectUsedPosLineIds([
        posLine({ id: 1, usedPosLineIds: [10, 11] }),
        posLine({ id: 2, usedPosLineIds: [11, 12] }),
        posLine({ id: 3 }),
      ]),
    ).toEqual([10, 11, 12]);
  });
});

describe('splitDownpaymentLines (:82-85)', () => {
  const lines = [
    posLine({ id: 1, productId: 5, saleOrderOriginId: 10 }),
    posLine({ id: 2, productId: 5, refundedOrderlineId: 99 }),
    posLine({ id: 3, productId: 6 }),
    posLine({ id: 4, productId: 5 }),
  ];

  test('used lines and other products are excluded; refunds are split out', () => {
    const split = splitDownpaymentLines(lines, [4], 5);
    expect(split.refundLines.map((line) => line.id)).toEqual([2]);
    expect(split.newLines.map((line) => line.id)).toEqual([1]);
  });
});

describe('computeRefundedDownpaymentPriceUnit (:87-92)', () => {
  test('the original POS price units minus the refund (test_downpayment_refund)', () => {
    expect(computeRefundedDownpaymentPriceUnit([10], 10)).toBe(0);
  });

  test('several original lines are summed', () => {
    expect(computeRefundedDownpaymentPriceUnit([10, 5], 10)).toBe(5);
  });
});

describe('planDownpaymentRefundWrites (:87-92)', () => {
  test('each refund writes its refunded sale order line', () => {
    expect(
      planDownpaymentRefundWrites(
        [posLine({ id: 2, refundedOrderlineSaleOrderLineId: 5, priceUnit: 10 })],
        new Map([[5, [10]]]),
      ),
    ).toEqual([{ saleOrderLineId: 5, priceUnit: 0 }]);
  });

  test('a refund without a sale order line writes nothing', () => {
    expect(planDownpaymentRefundWrites([posLine({ id: 2, priceUnit: 10 })], new Map())).toEqual([]);
  });
});

describe('groupDownpaymentLines (so_x_pos_order_lines, :94-95)', () => {
  test('lines group by origin sale order, keeping the ordered groups and the null key', () => {
    expect(
      groupDownpaymentLines([
        posLine({ id: 1, saleOrderOriginId: 10 }),
        posLine({ id: 2, refundedOrderlineSaleOrderOriginId: 20 }),
        posLine({ id: 3, saleOrderOriginId: 10 }),
        posLine({ id: 4 }),
      ]),
    ).toEqual([
      { saleOrderId: 10, lineIds: [1, 3] },
      { saleOrderId: 20, lineIds: [2] },
      { saleOrderId: null, lineIds: [4] },
    ]);
  });
});
