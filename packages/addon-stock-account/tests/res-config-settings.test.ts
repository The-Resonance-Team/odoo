import { describe, expect, test } from 'bun:test';

import { LOT_ON_INVOICE_IMPLIED_GROUP, STOCK_LANDED_COSTS_MODULE } from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/res_config_settings.py
// (pinned 67611077d3ee). Both fields are declarative settings with no method:
// module_stock_landed_costs installs the stock_landed_costs module (:7-8) and
// group_lot_on_invoice implies a group (:9-10).

describe('res.config.settings constants', () => {
  test('module_stock_landed_costs is the stock_landed_costs install switch', () => {
    expect(STOCK_LANDED_COSTS_MODULE).toBe('stock_landed_costs');
  });

  test('group_lot_on_invoice implies the lot-on-invoice group', () => {
    expect(LOT_ON_INVOICE_IMPLIED_GROUP).toBe('stock_account.group_lot_on_invoice');
  });
});
