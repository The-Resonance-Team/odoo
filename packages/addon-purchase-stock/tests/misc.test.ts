// Odoo 20 source: odoo-old/addons/purchase_stock/models/res_config_settings.py
// (:16-21), stock_replenish_mixin.py (:13-18) and account_move_line.py (:11-15).
import { describe, expect, test } from 'bun:test';

import { computeCogsMoveIds, computeIsInstalledSale, computeShowVendor } from '../index';

describe('computeIsInstalledSale (res_config_settings.py:16-21)', () => {
  test('the installed sale module id is kept, null when absent', () => {
    expect(computeIsInstalledSale(3n)).toBe(3n);
    expect(computeIsInstalledSale(null)).toBeNull();
  });
});

describe('computeShowVendor (_compute_show_vendor, stock_replenish_mixin.py:13-18)', () => {
  test('the vendor shows when the route has a buy rule', () => {
    expect(computeShowVendor(['pull', 'buy'])).toBe(true);
    expect(computeShowVendor(['pull'])).toBe(false);
  });
});

describe('computeCogsMoveIds (_compute_cogs_move_ids, account_move_line.py:11-15)', () => {
  test('a bill line linked to a purchase line takes its valued moves', () => {
    expect(
      computeCogsMoveIds({
        purchaseLineId: 5n,
        moves: [
          { id: 1n, isValued: true },
          { id: 2n, isValued: false },
          { id: 3n, isValued: true },
        ],
        currentCogsMoveIds: [9n],
      }),
    ).toEqual([1n, 3n]);
  });

  test('without purchase line the stock_account value is kept', () => {
    expect(
      computeCogsMoveIds({
        purchaseLineId: null,
        moves: [{ id: 1n, isValued: true }],
        currentCogsMoveIds: [9n],
      }),
    ).toEqual([9n]);
  });
});
