import { describe, expect, test } from 'bun:test';

import { receiptExtraData } from '@odoo/addon-l10n-es-pos';

describe('receiptExtraData (pos_order_receipt.py:9-13, generate_printer_data.js:8-16)', () => {
  test('a simplified invoice receipt carries the invoice name', () => {
    expect(receiptExtraData({ total_item_count: 2 }, true, 'F2/0001')).toEqual({
      total_item_count: 2,
      invoice_name: 'F2/0001',
    });
  });

  test("an empty account move name is written as Odoo's False, not omitted", () => {
    expect(receiptExtraData({}, true, null)).toEqual({ invoice_name: null });
  });

  test('a regular receipt has no invoice name', () => {
    expect(receiptExtraData({ total_item_count: 2 }, false, 'F1/0001')).toEqual({
      total_item_count: 2,
    });
  });

  test('does not mutate the input extra data', () => {
    const extraData = { total_item_count: 2 };
    receiptExtraData(extraData, true, 'F2/0001');
    expect(extraData).toEqual({ total_item_count: 2 });
  });
});
