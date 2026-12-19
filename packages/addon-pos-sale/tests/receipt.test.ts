// Odoo 20 source: odoo-old/addons/pos_sale/receipt/pos_order_receipt.py:9-16.
import { describe, expect, test } from 'bun:test';

import { generateReceiptLineData } from '../index';

describe('generateReceiptLineData (_order_receipt_generate_line_data, :9-16)', () => {
  test('each line gets its origin sale order name', () => {
    expect(
      generateReceiptLineData(
        [
          { name: 'Line 1', price: 10 },
          { name: 'Line 2', price: 20 },
        ],
        ['S0001', null],
      ),
    ).toEqual([
      { name: 'Line 1', price: 10, sale_order_name: 'S0001' },
      { name: 'Line 2', price: 20, sale_order_name: null },
    ]);
  });

  test('a missing name is Odoo False, null here', () => {
    expect(generateReceiptLineData([{ name: 'Line 1' }], [])[0]!.sale_order_name).toBeNull();
  });
});
