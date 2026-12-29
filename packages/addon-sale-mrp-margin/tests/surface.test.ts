import { describe, expect, test } from 'bun:test';

import * as saleMrpMargin from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp_margin at commit 67611077d3ee has
// only __init__.py (license header), __manifest__.py, i18n/ and tests/. It
// defines no model, method, field, compute, constraint or selection; its six
// tests assert purchase_price/margin values produced by inherited sale_mrp and
// sale_stock_margin behavior. This test pins the empty surface so no unported
// behavior can hide behind it.

describe('addon-sale-mrp-margin port surface', () => {
  test('the entry point exports nothing', () => {
    expect(Object.keys(saleMrpMargin)).toEqual([]);
  });
});
