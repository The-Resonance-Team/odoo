// Odoo 20 source: odoo-old/addons/website_sale_stock/models/sale_order.py:13-24
// (the sale_stock compute it delegates to is in addons/sale_stock). Odoo cases:
// tests/test_website_sale_stock_product_warehouse.py (the website warehouse and
// the manual warehouse kept on confirmation).
import { describe, expect, test } from 'bun:test';

import { computeWebsiteOrderWarehouseId } from '../index';

const base = {
  websiteId: 1n,
  state: 'draft',
  isNew: false,
  currentWarehouseId: null,
  websiteWarehouseId: null,
  defaultWarehouseId: null,
  orderUserDefaultWarehouseId: null,
  currentUserDefaultWarehouseId: null,
};

describe('computeWebsiteOrderWarehouseId (_compute_warehouse_id, sale_order.py:13-24)', () => {
  test('a website order takes the website warehouse first', () => {
    expect(
      computeWebsiteOrderWarehouseId({
        ...base,
        websiteWarehouseId: 7n,
        defaultWarehouseId: 8n,
        orderUserDefaultWarehouseId: 9n,
      }),
    ).toBe(7n);
  });

  test('without a website warehouse the sale_stock model default applies', () => {
    expect(
      computeWebsiteOrderWarehouseId({
        ...base,
        defaultWarehouseId: 8n,
        orderUserDefaultWarehouseId: 9n,
      }),
    ).toBe(8n);
  });

  test('then the order user default', () => {
    expect(computeWebsiteOrderWarehouseId({ ...base, orderUserDefaultWarehouseId: 9n })).toBe(9n);
  });

  test('then the current user default when still empty', () => {
    expect(computeWebsiteOrderWarehouseId({ ...base, currentUserDefaultWarehouseId: 10n })).toBe(
      10n,
    );
  });

  test('a new website order is computed like a draft one', () => {
    expect(
      computeWebsiteOrderWarehouseId({
        ...base,
        state: 'sale',
        isNew: true,
        websiteWarehouseId: 7n,
        currentWarehouseId: 5n,
      }),
    ).toBe(7n);
  });

  test('a confirmed website order keeps its manually set warehouse', () => {
    expect(
      computeWebsiteOrderWarehouseId({
        ...base,
        state: 'sale',
        websiteWarehouseId: 7n,
        currentWarehouseId: 5n,
      }),
    ).toBe(5n);
  });

  test('a non-website order uses the sale_stock compute', () => {
    expect(
      computeWebsiteOrderWarehouseId({ ...base, websiteId: null, defaultWarehouseId: 8n }),
    ).toBe(8n);
    expect(
      computeWebsiteOrderWarehouseId({
        ...base,
        websiteId: null,
        state: 'sale',
        currentWarehouseId: 5n,
        websiteWarehouseId: 7n,
      }),
    ).toBe(5n);
  });
});
