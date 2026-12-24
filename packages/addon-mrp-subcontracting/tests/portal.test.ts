import { describe, expect, test } from 'bun:test';

import {
  buildPortalProductionDomain,
  portalProductionFilters,
  portalProductionSortings,
  preparePortalCounterValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/controllers/portal.py.

describe('subcontracting portal', () => {
  // portal.py:38-47.
  test('the searchbar filters are sorted by key and the sortings keep their order', () => {
    expect(portalProductionFilters().map((filter) => filter.key)).toEqual(['all', 'done', 'ready']);
    expect(portalProductionFilters()[2].domain).toEqual([['state', '=', 'assigned']]);
    expect(portalProductionSortings()).toEqual([
      { key: 'date', label: 'Newest', order: 'create_date desc, id desc' },
      { key: 'name', label: 'Name', order: 'name asc, id asc' },
    ]);
  });

  // portal.py:29-43.
  test('the domain collects the partner subcontract receipts', () => {
    expect(
      buildPortalProductionDomain({
        commercialPartnerId: 7n,
        dateBegin: null,
        dateEnd: null,
        filterby: 'all',
      }),
    ).toEqual([
      ['partner_id.commercial_partner_id', '=', 7n],
      ['move_ids.is_subcontract', '=', true],
    ]);
  });

  test('the date period only applies when both bounds are given', () => {
    expect(
      buildPortalProductionDomain({
        commercialPartnerId: 7n,
        dateBegin: '2024-01-01',
        dateEnd: '2024-02-01',
        filterby: 'done',
      }),
    ).toEqual([
      ['partner_id.commercial_partner_id', '=', 7n],
      ['move_ids.is_subcontract', '=', true],
      ['create_date', '>', '2024-01-01'],
      ['create_date', '<=', '2024-02-01'],
      ['state', '=', 'done'],
    ]);
    expect(
      buildPortalProductionDomain({
        commercialPartnerId: 7n,
        dateBegin: '2024-01-01',
        dateEnd: null,
        filterby: 'all',
      }),
    ).toHaveLength(2);
  });

  // _prepare_portal_counter_values, portal.py:14-20.
  test('the production counter counts subcontract receipts', () => {
    expect(preparePortalCounterValues('production_count', 7n)).toEqual({
      model: 'stock.picking',
      domain: [
        ['partner_id.commercial_partner_id', '=', 7n],
        ['move_ids.is_subcontract', '=', true],
      ],
      operation: 'read',
    });
    expect(preparePortalCounterValues('order_count', 7n)).toBeNull();
  });
});
