import { describe, expect, test } from 'bun:test';

import { computePortalSaleOrderValues, prepareMoVals } from '../index';

// Odoo 20 source: odoo-old/addons/sale_mrp/models/stock_rule.py:4-10 and
// odoo-old/addons/sale_mrp/controllers/portal.py:6-18.

describe('prepareMoVals (_prepare_mo_vals)', () => {
  test('the sale line is copied only when set', () => {
    expect(prepareMoVals({ origin: 'S0001' }, 5n)).toEqual({
      origin: 'S0001',
      sale_line_id: 5n,
    });
    expect(prepareMoVals({ origin: 'S0001' }, null)).toEqual({ origin: 'S0001' });
  });
});

describe('computePortalSaleOrderValues (_sale_order_get_page_view_values)', () => {
  test('productions are exposed and turn the info cards on', () => {
    expect(computePortalSaleOrderValues({ hasInfoCards: false, mrpProductionIds: [1n] })).toEqual({
      mrpProductionIds: [1n],
      hasInfoCards: true,
    });
  });

  test('existing info cards stay on without productions', () => {
    expect(computePortalSaleOrderValues({ hasInfoCards: true, mrpProductionIds: [] })).toEqual({
      mrpProductionIds: [],
      hasInfoCards: true,
    });
    expect(computePortalSaleOrderValues({ hasInfoCards: false, mrpProductionIds: [] })).toEqual({
      mrpProductionIds: [],
      hasInfoCards: false,
    });
  });
});
