import { describe, expect, test } from 'bun:test';

import {
  checkDeliveryResupply,
  checkMultiwarehouseGroup,
  selectReceptionResupplyRuleIds,
} from '../index';
import type { StockRuleFields } from '../index';

// Odoo 20 source: odoo-old/addons/stock/models/stock_warehouse.py.

describe('checkMultiwarehouseGroup', () => {
  // _check_multiwarehouse_group, stock_warehouse.py:308-326.
  test('no active warehouse means no action', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [],
        multiWarehousesImplied: true,
        multiLocationsImplied: true,
      }),
    ).toBeNull();
  });

  test('one warehouse removes the multi-warehouse group when implied', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [1],
        multiWarehousesImplied: true,
        multiLocationsImplied: true,
      }),
    ).toEqual({
      removeMultiWarehouses: true,
      addMultiWarehouses: false,
      enableMultiLocations: false,
    });
  });

  test('one warehouse without the group changes nothing', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [1, 0],
        multiWarehousesImplied: false,
        multiLocationsImplied: false,
      }),
    ).toEqual({
      removeMultiWarehouses: false,
      addMultiWarehouses: false,
      enableMultiLocations: false,
    });
  });

  test('several warehouses add the group and enable locations through settings', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [2],
        multiWarehousesImplied: false,
        multiLocationsImplied: false,
      }),
    ).toEqual({
      removeMultiWarehouses: false,
      addMultiWarehouses: true,
      enableMultiLocations: true,
    });
  });

  test('several warehouses with locations already enabled only add the groups', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [2],
        multiWarehousesImplied: false,
        multiLocationsImplied: true,
      }),
    ).toEqual({
      removeMultiWarehouses: false,
      addMultiWarehouses: true,
      enableMultiLocations: false,
    });
  });

  test('several warehouses with the group implied change nothing', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [3],
        multiWarehousesImplied: true,
        multiLocationsImplied: true,
      }),
    ).toEqual({
      removeMultiWarehouses: false,
      addMultiWarehouses: false,
      enableMultiLocations: false,
    });
  });

  test('the maximum count across companies drives the decision', () => {
    expect(
      checkMultiwarehouseGroup({
        activeWarehouseCounts: [1, 4, 2],
        multiWarehousesImplied: false,
        multiLocationsImplied: true,
      }),
    ).toEqual({
      removeMultiWarehouses: false,
      addMultiWarehouses: true,
      enableMultiLocations: false,
    });
  });
});

const rule = (overrides: Partial<StockRuleFields> & { id: bigint }): StockRuleFields => ({
  routeId: null,
  routeSupplierWarehouseId: null,
  action: 'pull',
  locationSrcId: null,
  locationSrcUsage: null,
  locationDestId: null,
  locationDestUsage: null,
  pickingTypeId: null,
  ...overrides,
});

describe('selectReceptionResupplyRuleIds', () => {
  // _check_reception_resupply, stock_warehouse.py:875-883.
  test('push rules from transit on a resupply route of the warehouse are updated', () => {
    const rules = [
      rule({ id: 1n, routeSupplierWarehouseId: 7n, action: 'push', locationSrcUsage: 'transit' }),
      rule({ id: 2n, routeSupplierWarehouseId: 7n, action: 'pull', locationSrcUsage: 'transit' }),
      rule({ id: 3n, routeSupplierWarehouseId: 7n, action: 'push', locationSrcUsage: 'internal' }),
      rule({ id: 4n, routeSupplierWarehouseId: 8n, action: 'push', locationSrcUsage: 'transit' }),
      rule({ id: 5n, routeSupplierWarehouseId: 7n, action: 'push', locationSrcUsage: 'transit' }),
    ];
    expect(selectReceptionResupplyRuleIds(rules, [7n])).toEqual([1n, 5n]);
  });

  test('a rule without a route is never selected', () => {
    const rules = [rule({ id: 1n, action: 'push', locationSrcUsage: 'transit' })];
    expect(selectReceptionResupplyRuleIds(rules, [7n])).toEqual([]);
  });
});

describe('checkDeliveryResupply', () => {
  // _check_delivery_resupply, stock_warehouse.py:885-900.
  const base = {
    warehouseIds: [7n],
    mtoRouteIds: [20n],
    lotStockIds: [3n],
    deliverySteps: 'ship_only',
    outTypeId: 30n,
    pickTypeId: 31n,
  };

  test('ship-only delivery targets the outgoing type', () => {
    expect(checkDeliveryResupply({ ...base, rules: [] }).pickingTypeId).toBe(30n);
  });

  test('any other delivery step targets the pick type', () => {
    expect(
      checkDeliveryResupply({ ...base, deliverySteps: 'pick_ship', rules: [] }).pickingTypeId,
    ).toBe(31n);
  });

  test('rules match the resupply route or the MTO route', () => {
    const rules = [
      rule({
        id: 1n,
        routeSupplierWarehouseId: 7n,
        locationSrcId: 3n,
        locationDestUsage: 'transit',
      }),
      rule({ id: 2n, routeId: 20n, locationSrcId: 3n, locationDestUsage: 'transit' }),
      rule({
        id: 3n,
        routeSupplierWarehouseId: 8n,
        routeId: 21n,
        locationSrcId: 3n,
        locationDestUsage: 'transit',
      }),
    ];
    expect(checkDeliveryResupply({ ...base, rules }).ruleIds).toEqual([1n, 2n]);
  });

  test('push, non-transit and wrong-source rules are excluded', () => {
    const rules = [
      rule({
        id: 1n,
        routeSupplierWarehouseId: 7n,
        action: 'push',
        locationSrcId: 3n,
        locationDestUsage: 'transit',
      }),
      rule({
        id: 2n,
        routeSupplierWarehouseId: 7n,
        locationSrcId: 3n,
        locationDestUsage: 'internal',
      }),
      rule({
        id: 3n,
        routeSupplierWarehouseId: 7n,
        locationSrcId: 4n,
        locationDestUsage: 'transit',
      }),
      rule({
        id: 4n,
        routeSupplierWarehouseId: 7n,
        locationSrcId: null,
        locationDestUsage: 'transit',
      }),
    ];
    expect(checkDeliveryResupply({ ...base, rules }).ruleIds).toEqual([]);
  });

  test('a rule with neither route nor supplier warehouse is excluded', () => {
    const rules = [rule({ id: 1n, locationSrcId: 3n, locationDestUsage: 'transit' })];
    expect(checkDeliveryResupply({ ...base, rules }).ruleIds).toEqual([]);
  });
});
