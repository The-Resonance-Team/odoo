// Odoo 20 source: odoo-old/addons/pos_sale/models/pos_order_line.py:6-55 and
// pos_order.py:132-163 (_prepare_account_move_line_data).
import { describe, expect, test } from 'bun:test';

import {
  computeHasDefaultProduct,
  computeQtyDelivered,
  posOrderLineSaleLoadFields,
  prepareAccountMoveLineData,
  prepareRefundData,
} from '../index';

import type { PosMoveLineData } from '../index';

describe('computeQtyDelivered (_compute_qty_delivered, pos_order_line.py:29-35)', () => {
  test('a paid order delivers the quantity', () => {
    expect(computeQtyDelivered('paid', 3)).toBe(3);
  });

  test('a done order delivers the quantity', () => {
    expect(computeQtyDelivered('done', 3)).toBe(3);
  });

  test('a draft order delivers nothing', () => {
    expect(computeQtyDelivered('draft', 3)).toBe(0);
  });
});

describe('computeHasDefaultProduct (_compute_has_default_product, :24-27)', () => {
  test('the config default product is flagged', () => {
    expect(computeHasDefaultProduct(7, 7)).toBe(true);
  });

  test('another product is not', () => {
    expect(computeHasDefaultProduct(7, 8)).toBe(false);
  });

  test('two unset products are equal', () => {
    expect(computeHasDefaultProduct(null, null)).toBe(true);
  });
});

describe('prepareRefundData (_prepare_refund_data, :49-55)', () => {
  test('the sale order line link is cleared and other values kept', () => {
    expect(prepareRefundData({ id: 1, qty: -2, saleOrderLineId: 9, saleOrderOriginId: 4 })).toEqual(
      { id: 1, qty: -2, saleOrderLineId: null, saleOrderOriginId: 4 },
    );
  });
});

describe('posOrderLineSaleLoadFields (_load_pos_data_fields, :37-47)', () => {
  test('the sale fields are appended to the base list', () => {
    expect(posOrderLineSaleLoadFields(['product_id'])).toEqual([
      'product_id',
      'sale_order_origin_id',
      'sale_order_line_id',
      'down_payment_details',
      'has_default_product',
      'sale_order_line_name',
    ]);
  });
});

type MoveLineOverrides = Partial<NonNullable<NonNullable<PosMoveLineData['metadata']>['line']>>;

const moveLine = (overrides: MoveLineOverrides = {}): PosMoveLineData => ({
  accountMoveLine: { name: 'base', extra_tax_data: { computation_key: 'down_payment' } },
  metadata: {
    line: {
      saleOrderOriginId: 1,
      displayName: 'DP line',
      downPaymentDetails: [{ percentageValue: 20 }],
      saleOrderLineId: 9,
      productId: 5,
      ...overrides,
    },
  },
});

describe('prepareAccountMoveLineData (_prepare_account_move_line_data, pos_order.py:132-163)', () => {
  test('aggregated lines are returned untouched', () => {
    const lines = [moveLine()];
    expect(prepareAccountMoveLineData({ aggregate: true, lines, downPaymentProductId: 5 })).toEqual(
      { lines, analyticAssignments: [] },
    );
  });

  test('a sale order line renames the move and plans the analytic assignment', () => {
    const result = prepareAccountMoveLineData({
      aggregate: false,
      lines: [moveLine()],
      downPaymentProductId: 8,
    });
    expect(result.lines[0]!.accountMoveLine.name).toBe('DP line of 20%');
    expect(result.analyticAssignments).toEqual([{ lineIndex: 0, saleOrderLineId: 9 }]);
  });

  test('a zero percentage is not appended', () => {
    const result = prepareAccountMoveLineData({
      aggregate: false,
      lines: [moveLine({ downPaymentDetails: [{ percentageValue: 0 }] })],
      downPaymentProductId: 8,
    });
    expect(result.lines[0]!.accountMoveLine.name).toBe('DP line');
  });

  test('another computation key is not appended', () => {
    const result = prepareAccountMoveLineData({
      aggregate: false,
      lines: [
        {
          accountMoveLine: { name: 'base', extra_tax_data: { computation_key: 'other' } },
          metadata: { line: { saleOrderOriginId: 1, displayName: 'X', productId: 8 } },
        },
      ],
      downPaymentProductId: 8,
    });
    expect(result.lines[0]!.accountMoveLine.name).toBe('X');
  });

  test('the down payment product flags the move line', () => {
    const result = prepareAccountMoveLineData({
      aggregate: false,
      lines: [moveLine({ saleOrderOriginId: null, productId: 5 })],
      downPaymentProductId: 5,
    });
    expect(result.lines[0]!.accountMoveLine.is_downpayment).toBe(true);
  });

  test('a line without POS metadata is unchanged', () => {
    const entry: PosMoveLineData = { accountMoveLine: { name: 'base' }, metadata: {} };
    expect(
      prepareAccountMoveLineData({ aggregate: false, lines: [entry], downPaymentProductId: 5 })
        .lines[0],
    ).toBe(entry);
  });

  test('the input move values are not mutated', () => {
    const entry = moveLine();
    prepareAccountMoveLineData({ aggregate: false, lines: [entry], downPaymentProductId: 5 });
    expect(entry.accountMoveLine.name).toBe('base');
    expect(entry.accountMoveLine.is_downpayment).toBeUndefined();
  });
});
