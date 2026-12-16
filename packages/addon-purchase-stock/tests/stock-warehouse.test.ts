// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock.py (:83-153).
// The cases are derived from the cited source lines; test_routes.py covers the
// buy route setup.
import { describe, expect, test } from 'bun:test';

import {
  buildBuyRuleValues,
  computeAllRouteIds,
  computeBuyRouteWarehouseIds,
  computeBuyToResupply,
  renameBuyRule,
} from '../index';

describe('computeBuyToResupply (_compute_buy_to_resupply, stock.py:83-86)', () => {
  test('a warehouse on the route buys to resupply', () => {
    expect(
      computeBuyToResupply({
        warehouseId: 1n,
        routeWarehouseIds: [1n],
        routeWarehouseSelectable: false,
      }),
    ).toBe(true);
  });

  test('a selectable route with no warehouse makes every warehouse buy', () => {
    expect(
      computeBuyToResupply({
        warehouseId: 1n,
        routeWarehouseIds: [],
        routeWarehouseSelectable: true,
      }),
    ).toBe(true);
  });

  test('a selectable route with other warehouses excludes this one', () => {
    expect(
      computeBuyToResupply({
        warehouseId: 1n,
        routeWarehouseIds: [2n],
        routeWarehouseSelectable: true,
      }),
    ).toBe(false);
  });
});

describe('computeBuyRouteWarehouseIds (_inverse_buy_to_resupply, stock.py:88-98)', () => {
  test('setting the flag links the warehouse', () => {
    expect(
      computeBuyRouteWarehouseIds({
        warehouseId: 2n,
        buyToResupply: true,
        routeWarehouseIds: [1n],
      }),
    ).toEqual([1n, 2n]);
    expect(
      computeBuyRouteWarehouseIds({
        warehouseId: 1n,
        buyToResupply: true,
        routeWarehouseIds: [1n],
      }),
    ).toEqual([1n]);
  });

  test('clearing the flag unlinks it', () => {
    expect(
      computeBuyRouteWarehouseIds({
        warehouseId: 1n,
        buyToResupply: false,
        routeWarehouseIds: [1n, 2n],
      }),
    ).toEqual([2n]);
  });
});

describe('buildBuyRuleValues (_generate_global_route_rules_values, stock.py:107-129)', () => {
  const input = {
    receptionSteps: 'one_step',
    buyToResupply: true,
    companyId: 1n,
    pickingTypeId: 2n,
    routeId: 3n,
    locationDestId: 4n,
    ruleName: 'WH: Buy',
  };

  test('a one-step receipt does not propagate cancellation', () => {
    const values = buildBuyRuleValues(input);
    expect(values.createValues).toEqual({
      action: 'buy',
      pickingTypeId: 2n,
      companyId: 1n,
      routeId: 3n,
      propagateCancel: false,
    });
    expect(values.updateValues).toEqual({
      active: true,
      name: 'WH: Buy',
      locationDestId: 4n,
      propagateCancel: false,
    });
  });

  test('a multi-step receipt propagates cancellation and the flag drives active', () => {
    const values = buildBuyRuleValues({
      ...input,
      receptionSteps: 'two_steps',
      buyToResupply: false,
    });
    expect(values.createValues.propagateCancel).toBe(true);
    expect(values.updateValues).toEqual({
      active: false,
      name: 'WH: Buy',
      locationDestId: 4n,
      propagateCancel: true,
    });
  });
});

describe('computeAllRouteIds (_get_all_routes, stock.py:130-133)', () => {
  test('the buy route of resupplying warehouses is added once', () => {
    expect(
      computeAllRouteIds({
        warehouseRouteIds: [1n, 2n],
        warehouses: [
          { buyToResupply: true, buyPullRouteId: 3n },
          { buyToResupply: true, buyPullRouteId: 3n },
          { buyToResupply: false, buyPullRouteId: 4n },
          { buyToResupply: true, buyPullRouteId: null },
        ],
      }),
    ).toEqual([1n, 2n, 3n]);
  });
});

describe('renameBuyRule (_update_name_and_code, stock.py:146-153)', () => {
  test('the first warehouse name occurrence is replaced', () => {
    expect(renameBuyRule({ ruleName: 'WH: Buy WH', warehouseName: 'WH', newName: 'Shop' })).toBe(
      'Shop: Buy WH',
    );
  });

  test('no new name keeps the rule name', () => {
    expect(renameBuyRule({ ruleName: 'WH: Buy', warehouseName: 'WH', newName: null })).toBe(
      'WH: Buy',
    );
  });
});
