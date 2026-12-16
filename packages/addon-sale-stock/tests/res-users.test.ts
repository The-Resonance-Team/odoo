// Odoo 20 source: odoo-old/addons/sale_stock/models/res_users.py.
import { describe, expect, test } from 'bun:test';

import { getDefaultWarehouseId } from '../index';

describe('getDefaultWarehouseId (_get_default_warehouse_id, res_users.py:11-14)', () => {
  test('the user warehouse property wins', () => {
    expect(getDefaultWarehouseId(7n, 9n)).toBe(7n);
  });

  test('without a property the super() warehouse is used', () => {
    expect(getDefaultWarehouseId(null, 9n)).toBe(9n);
    expect(getDefaultWarehouseId(null, null)).toBeNull();
  });
});
