import { describe, expect, test } from 'bun:test';

import {
  DROPSHIP_PICKING_TYPE_CODE,
  addSaleCompanyToRuleDomain,
  computeDefaultLocationDestId,
  computeDefaultLocationSrcId,
  computeOutgoingLotDomain,
  computePickingTypeCodeDomain,
  computeShowPickingType,
  computeShowReturnPickingType,
  computeWarehouseId,
  dropshipCodeOndelete,
  excludeDropshipRouteDomain,
  prependSaleLineMergeGroup,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/stock.py and
// stock_replenish_mixin.py.

describe('prependSaleLineMergeGroup (_get_procurements_to_merge_groupby, :11-15)', () => {
  test('the sale line id comes first in the merge key', () => {
    // purchase_stock's key is (product, uom, propagate_cancel, ...).
    expect(prependSaleLineMergeGroup(7n, ['product', 1n, true])).toEqual([7n, 'product', 1n, true]);
  });

  test('a missing sale line stays null and still separates keys', () => {
    expect(prependSaleLineMergeGroup(null, ['product'])).toEqual([null, 'product']);
  });
});

describe('computePickingTypeCodeDomain (_compute_picking_type_code_domain, :17-22)', () => {
  test('a buy rule also accepts dropship', () => {
    // :21 rule.picking_type_code_domain += ['dropship'].
    expect(computePickingTypeCodeDomain('buy', [])).toEqual(['dropship']);
    expect(computePickingTypeCodeDomain('buy', ['incoming'])).toEqual(['incoming', 'dropship']);
  });

  test('another action keeps the base domain', () => {
    expect(computePickingTypeCodeDomain('pull', ['incoming'])).toEqual(['incoming']);
    expect(computePickingTypeCodeDomain(null, [])).toEqual([]);
  });

  test('the base array is not modified', () => {
    const base = ['incoming'];
    computePickingTypeCodeDomain('buy', base);
    expect(base).toEqual(['incoming']);
  });
});

describe('addSaleCompanyToRuleDomain (_get_rule_domain, :24-30)', () => {
  const base = [['location_dest_id', 'in', [1n]]] as const;

  test('a sale line with a company restricts the rule to it', () => {
    // :29 domain = Domain.AND([domain, [('company_id', '=', ...)]]).
    expect(addSaleCompanyToRuleDomain(base, { hasSaleLineId: true, companyId: 5n })).toEqual([
      ['location_dest_id', 'in', [1n]],
      ['company_id', '=', 5n],
    ]);
  });

  test('no sale line keeps the base domain', () => {
    expect(addSaleCompanyToRuleDomain(base, { hasSaleLineId: false, companyId: 5n })).toEqual(base);
  });

  test('no company keeps the base domain', () => {
    expect(addSaleCompanyToRuleDomain(base, { hasSaleLineId: true, companyId: null })).toEqual(
      base,
    );
  });

  test('the base domain is not modified', () => {
    const input = [['action', '!=', 'push']] as [string, string, unknown][];
    addSaleCompanyToRuleDomain(input, { hasSaleLineId: true, companyId: 5n });
    expect(input).toEqual([['action', '!=', 'push']]);
  });
});

describe('computeWarehouseId (_compute_warehouse_id, :67-72)', () => {
  test('a dropship type has no warehouse', () => {
    // :70-72 picking_type.warehouse_id = False.
    expect(computeWarehouseId('dropship', 3n, 4n)).toBeNull();
    expect(computeWarehouseId('dropship', null, 4n)).toBeNull();
  });

  test('other types keep or fall back to the company warehouse', () => {
    // stock_picking_type.py:503-510.
    expect(computeWarehouseId('outgoing', 3n, 4n)).toBe(3n);
    expect(computeWarehouseId('outgoing', null, 4n)).toBe(4n);
    expect(computeWarehouseId('outgoing', null, null)).toBeNull();
  });
});

describe('computeDefaultLocationSrcId (_compute_default_location_src_id, :54-58)', () => {
  test('a dropship type sources from the supplier', () => {
    expect(computeDefaultLocationSrcId('dropship', 20n, 11n)).toBe(11n);
  });

  test('the base codes keep their locations', () => {
    // stock_picking_type.py:464-473: incoming from supplier, else warehouse.
    expect(computeDefaultLocationSrcId('incoming', 20n, 11n)).toBe(11n);
    expect(computeDefaultLocationSrcId('outgoing', 20n, 11n)).toBe(20n);
    expect(computeDefaultLocationSrcId('internal', 20n, 11n)).toBe(20n);
  });
});

describe('computeDefaultLocationDestId (_compute_default_location_dest_id, :60-65)', () => {
  test('a dropship type delivers to the customer', () => {
    expect(computeDefaultLocationDestId('dropship', 20n, 12n)).toBe(12n);
  });

  test('the base codes keep their locations', () => {
    // stock_picking_type.py:475-484: outgoing to customer, else warehouse.
    expect(computeDefaultLocationDestId('outgoing', 20n, 12n)).toBe(12n);
    expect(computeDefaultLocationDestId('incoming', 20n, 12n)).toBe(20n);
    expect(computeDefaultLocationDestId('internal', 20n, 12n)).toBe(20n);
  });

  test('Odoo test_delivery_type: an incoming type switched to outgoing uses the warehouse and the customer', () => {
    // The test changes code from incoming to outgoing and checks the source is
    // warehouse_id.lot_stock_id and the destination the customers location.
    expect(computeDefaultLocationSrcId('outgoing', 20n, 11n)).toBe(20n);
    expect(computeDefaultLocationDestId('outgoing', 20n, 12n)).toBe(12n);
  });
});

describe('computeShowPickingType / computeShowReturnPickingType (:74-84)', () => {
  test('the four operation codes are shown', () => {
    for (const code of ['incoming', 'outgoing', 'internal', 'dropship']) {
      expect(computeShowPickingType(code)).toBe(true);
      expect(computeShowReturnPickingType(code)).toBe(true);
    }
  });

  test('other codes are hidden', () => {
    expect(computeShowPickingType('other')).toBe(false);
    expect(computeShowReturnPickingType('other')).toBe(false);
  });
});

describe('the dropship picking type code (:51-53)', () => {
  test('the added selection value is dropship', () => {
    expect(DROPSHIP_PICKING_TYPE_CODE).toBe('dropship');
  });

  test('ondelete archives the type as outgoing', () => {
    // ondelete={'dropship': lambda recs: recs.write({'code': 'outgoing', 'active': False})}.
    expect(dropshipCodeOndelete()).toEqual({ code: 'outgoing', active: false });
  });
});

describe('computeOutgoingLotDomain (_get_outgoing_domain, :88-92)', () => {
  test('the base domain is ORed with the customer/supplier subdomain', () => {
    // Domain.OR([res, [('location_dest_id.usage', '=', 'customer'),
    //                  ('location_id.usage', '=', 'supplier')]]).
    expect(computeOutgoingLotDomain([['picking_code', '=', 'outgoing']])).toEqual([
      '|',
      ['picking_code', '=', 'outgoing'],
      ['location_dest_id.usage', '=', 'customer'],
      ['location_id.usage', '=', 'supplier'],
    ]);
  });

  test('an empty base domain still ORs the two leaves', () => {
    expect(computeOutgoingLotDomain([])).toEqual([
      '|',
      ['location_dest_id.usage', '=', 'customer'],
      ['location_id.usage', '=', 'supplier'],
    ]);
  });
});

describe('excludeDropshipRouteDomain (_get_allowed_route_domain, stock_replenish_mixin.py:10-13)', () => {
  test('the dropship route is excluded from the allowed routes', () => {
    // Odoo test_product_replenish_wizard_excludes_dropship_routes.
    expect(excludeDropshipRouteDomain([['product_selectable', '=', true]], 42n)).toEqual([
      ['product_selectable', '=', true],
      ['id', '!=', 42n],
    ]);
  });

  test('the base domain is kept first, unmodified', () => {
    const base = [['rule_ids.location_src_id', '!=', 7n]] as [string, string, bigint][];
    excludeDropshipRouteDomain(base, 42n);
    expect(base).toEqual([['rule_ids.location_src_id', '!=', 7n]]);
  });
});
