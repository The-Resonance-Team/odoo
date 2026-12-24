import { describe, expect, test } from 'bun:test';

import { useInventoryValuation } from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/account_move_line.py
//   _use_inventory_valuation :7-13.

describe('useInventoryValuation (_use_inventory_valuation, :7-13)', () => {
  test('a false base decision stays false', () => {
    expect(useInventoryValuation(false, [{ isDropshipped: false }])).toBe(false);
  });

  test('no related move keeps the base decision', () => {
    // :13 all(...) over an empty recordset is True.
    expect(useInventoryValuation(true, [])).toBe(true);
  });

  test('non-dropshipped moves keep the base decision', () => {
    expect(useInventoryValuation(true, [{ isDropshipped: false }, { isDropshipped: false }])).toBe(
      true,
    );
  });

  test('one dropshipped move disables the inventory valuation', () => {
    // sale_line_ids.move_ids | purchase_line_id.move_ids.
    expect(useInventoryValuation(true, [{ isDropshipped: false }, { isDropshipped: true }])).toBe(
      false,
    );
  });
});
