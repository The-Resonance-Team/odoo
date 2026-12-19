// Odoo 20 source:
// odoo-old/addons/website_sale_stock/models/res_config_settings.py:9-14.
import { describe, expect, test } from 'bun:test';

import { getWebsiteWarehouseDomain } from '../index';

describe('getWebsiteWarehouseDomain (website_warehouse_id domain)', () => {
  test('user companies and the website company are selectable', () => {
    expect(getWebsiteWarehouseDomain([1n, 2n], [3n])).toEqual([['company_id', 'in', [1n, 2n, 3n]]]);
  });

  test('the lists are concatenated without deduplication', () => {
    expect(getWebsiteWarehouseDomain([], [2n, 2n])).toEqual([['company_id', 'in', [2n, 2n]]]);
  });
});
