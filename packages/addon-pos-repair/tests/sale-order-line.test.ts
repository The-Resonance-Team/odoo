import { describe, expect, test } from 'bun:test';

import {
  POS_REPAIR_SALE_ORDER_LINE_FIELDS,
  computeIsRepairLine,
  saleOrderLinePosLoadFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_repair/models/sale_order_line.py.
//   _compute_is_repair_line :10-14  (depends on move_ids.repair_id)
//   _load_pos_data_fields   :17-20
// The addon ships only a frontend tour (pos_repair/static/tests/tours/ and
// tests/test_frontend.py) and no Python unit test for these methods; the cases
// below are transcribed from the method bodies at the pin.

describe('computeIsRepairLine (_compute_is_repair_line, :12-14)', () => {
  test('a line with a move linked to a repair is a repair line', () => {
    expect(computeIsRepairLine([{ repairId: 7 }])).toBe(true);
  });

  test('a line is a repair line when any move has a repair', () => {
    expect(computeIsRepairLine([{ repairId: null }, { repairId: 3 }])).toBe(true);
  });

  test('moves without a repair are not repair lines', () => {
    expect(computeIsRepairLine([{ repairId: null }, { repairId: undefined }])).toBe(false);
  });

  test('no moves means not a repair line', () => {
    expect(computeIsRepairLine([])).toBe(false);
  });
});

describe('saleOrderLinePosLoadFields (_load_pos_data_fields, :17-20)', () => {
  test('appends is_repair_line to the super fields', () => {
    expect(saleOrderLinePosLoadFields(['name', 'product_id'])).toEqual([
      'name',
      'product_id',
      'is_repair_line',
    ]);
  });

  test('the appended field name matches the Odoo field', () => {
    expect([...POS_REPAIR_SALE_ORDER_LINE_FIELDS]).toEqual(['is_repair_line']);
  });

  test('does not mutate the base list', () => {
    const base = ['name'];
    saleOrderLinePosLoadFields(base);
    expect(base).toEqual(['name']);
  });
});
