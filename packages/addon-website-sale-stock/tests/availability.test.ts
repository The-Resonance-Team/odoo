// Odoo 20 source: odoo-old/addons/website_sale_stock/models/product_product.py,
// models/website.py. Odoo cases: tests/test_website_sale_stock_product_warehouse.py.
import { describe, expect, test } from 'bun:test';

import {
  computeWarehouseFreeQty,
  getShopWarehouseId,
  resolveAvailabilityWarehouseId,
} from '../index';

const warehouse1 = 1n;
const warehouse2 = 2n;

describe('computeWarehouseFreeQty (_get_free_qty, product_product.py:9-17)', () => {
  // setUpClass of test_website_sale_stock_product_warehouse.py: 10 of product A
  // in WH1 and 15 in WH2 (25 in total), 10 of product B in WH2.
  const productA = {
    totalFreeQty: 25,
    freeQtyByWarehouse: new Map([
      [warehouse1, 10],
      [warehouse2, 15],
    ]),
  };
  const productB = { totalFreeQty: 10, freeQtyByWarehouse: new Map([[warehouse2, 10]]) };

  test('a given warehouse only counts its own stock', () => {
    expect(computeWarehouseFreeQty(warehouse2, productA)).toBe(15);
    expect(computeWarehouseFreeQty(warehouse2, productB)).toBe(10);
  });

  test('without a warehouse all warehouses are summed', () => {
    expect(computeWarehouseFreeQty(null, productA)).toBe(25);
    expect(computeWarehouseFreeQty(null, productB)).toBe(10);
  });

  test('a warehouse without quants has no free quantity', () => {
    expect(computeWarehouseFreeQty(warehouse1, productB)).toBe(0);
  });
});

describe('resolveAvailabilityWarehouseId (_get_product_available_qty, website.py:11-22)', () => {
  test('an explicit warehouse wins', () => {
    expect(resolveAvailabilityWarehouseId(warehouse1, warehouse2)).toBe(warehouse1);
  });

  test('the website warehouse is the default', () => {
    expect(resolveAvailabilityWarehouseId(null, warehouse2)).toBe(warehouse2);
  });

  test('no warehouse anywhere means all warehouses', () => {
    expect(resolveAvailabilityWarehouseId(null, null)).toBeNull();
  });
});

describe('getShopWarehouseId (_get_shop_warehouse_id, sale_order.py:76-88)', () => {
  test('the shop uses the website warehouse', () => {
    expect(getShopWarehouseId(warehouse2)).toBe(warehouse2);
  });

  test('a website without warehouse considers all warehouses', () => {
    expect(getShopWarehouseId(null)).toBeNull();
  });
});
