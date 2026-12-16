// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock_rule.py
// (:34-57, :165-229, :393-424). test_routes.py and test_purchase_lead_time.py
// cover the route and lead-time paths; the cases here are derived from the
// cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  addReceptionRoute,
  computeLeadDays,
  computePickingTypeCodeDomain,
  filterWarehouseRoutes,
  getNonPushPullRuleActions,
  isValidResupplyRoute,
  onchangeActionLocationSrc,
  supplierSearchPlan,
} from '../index';

describe('computePickingTypeCodeDomain (_compute_picking_type_code_domain, stock_rule.py:34-39)', () => {
  test('a buy rule restricts to incoming', () => {
    expect(computePickingTypeCodeDomain({ action: 'buy', baseDomain: [] })).toEqual(['incoming']);
  });

  test("a non-empty base domain is kept, as Python 'or' does", () => {
    expect(computePickingTypeCodeDomain({ action: 'buy', baseDomain: ['outgoing'] })).toEqual([
      'outgoing',
    ]);
  });

  test('another action keeps the base domain', () => {
    expect(computePickingTypeCodeDomain({ action: 'pull', baseDomain: [] })).toEqual([]);
  });
});

describe('onchangeActionLocationSrc (_onchange_action, stock_rule.py:41-44)', () => {
  test('a buy rule clears the source location', () => {
    expect(onchangeActionLocationSrc({ action: 'buy', locationSrcId: 1n })).toBeNull();
    expect(onchangeActionLocationSrc({ action: 'pull', locationSrcId: 1n })).toBe(1n);
  });
});

describe('addReceptionRoute (run, stock_rule.py:46-57)', () => {
  test('a buy route adds the warehouse reception route once', () => {
    expect(
      addReceptionRoute({
        routes: [{ id: 1n, ruleActions: ['pull', 'buy'] }],
        warehouseReceptionRouteId: 9n,
      }),
    ).toEqual([1n, 9n]);
    expect(
      addReceptionRoute({
        routes: [
          { id: 1n, ruleActions: ['buy'] },
          { id: 9n, ruleActions: [] },
        ],
        warehouseReceptionRouteId: 9n,
      }),
    ).toEqual([1n, 9n]);
  });

  test('no route or no buy rule leaves the routes', () => {
    expect(addReceptionRoute({ routes: [], warehouseReceptionRouteId: 9n })).toEqual([]);
    expect(
      addReceptionRoute({
        routes: [{ id: 1n, ruleActions: ['pull'] }],
        warehouseReceptionRouteId: 9n,
      }),
    ).toEqual([1n]);
  });
});

describe('filterWarehouseRoutes (_filter_warehouse_routes, stock_rule.py:165-170)', () => {
  test('a buy route needs a seller or a confirmed purchase', () => {
    expect(
      filterWarehouseRoutes({
        routeHasBuyRule: true,
        hasSellerOrConfirmedPurchase: false,
        superResult: true,
      }),
    ).toBe(false);
    expect(
      filterWarehouseRoutes({
        routeHasBuyRule: true,
        hasSellerOrConfirmedPurchase: true,
        superResult: true,
      }),
    ).toBe(true);
  });

  test('other routes keep the generic result', () => {
    expect(
      filterWarehouseRoutes({
        routeHasBuyRule: false,
        hasSellerOrConfirmedPurchase: false,
        superResult: true,
      }),
    ).toBe(true);
  });
});

describe('isValidResupplyRoute (_is_valid_resupply_route_for_product, stock_rule.py:416-419)', () => {
  test('a buy route only needs a seller or confirmed purchase', () => {
    expect(
      isValidResupplyRoute({
        routeHasBuyRule: true,
        hasSellerOrConfirmedPurchase: true,
        superResult: false,
      }),
    ).toBe(true);
    expect(
      isValidResupplyRoute({
        routeHasBuyRule: true,
        hasSellerOrConfirmedPurchase: false,
        superResult: true,
      }),
    ).toBe(false);
    expect(
      isValidResupplyRoute({
        routeHasBuyRule: false,
        hasSellerOrConfirmedPurchase: false,
        superResult: true,
      }),
    ).toBe(true);
  });
});

describe('getNonPushPullRuleActions (_get_non_push_pull_rule_actions, stock_rule.py:421-424)', () => {
  test('buy is added', () => {
    expect(getNonPushPullRuleActions(['pull'])).toEqual(['pull', 'buy']);
  });
});

describe('computeLeadDays (_get_lead_days, stock_rule.py:180-208)', () => {
  const base = { total_delay: 1, purchase_delay: 0, no_vendor_found_delay: 0 };

  test('without a buy rule the delays are unchanged', () => {
    expect(
      computeLeadDays({
        baseDelays: base,
        hasBuyRule: false,
        sellerInfo: null,
        ignoreVendorLeadTime: false,
        companyDaysToPurchase: 4,
        bypassDelayDescription: false,
      }),
    ).toEqual({ delays: base, delayDescription: [] });
  });

  test('without a seller a year of delay is added', () => {
    expect(
      computeLeadDays({
        baseDelays: base,
        hasBuyRule: true,
        sellerInfo: null,
        ignoreVendorLeadTime: false,
        companyDaysToPurchase: 4,
        bypassDelayDescription: false,
      }),
    ).toEqual({
      delays: { total_delay: 366, purchase_delay: 0, no_vendor_found_delay: 365 },
      delayDescription: [{ key: 'no_vendor_found', days: 365 }],
    });
  });

  test('the vendor delay and the days to purchase are cumulative and described', () => {
    expect(
      computeLeadDays({
        baseDelays: base,
        hasBuyRule: true,
        sellerInfo: { delay: 3 },
        ignoreVendorLeadTime: false,
        companyDaysToPurchase: 4,
        bypassDelayDescription: false,
      }),
    ).toEqual({
      delays: { total_delay: 8, purchase_delay: 3, no_vendor_found_delay: 0 },
      delayDescription: [
        { key: 'receipt_date', days: 3 },
        { key: 'vendor_lead_time', days: 3 },
        { key: 'order_deadline', days: 4 },
        { key: 'days_to_purchase', days: 4 },
      ],
    });
  });

  test('ignoring the vendor lead time keeps only the days to purchase', () => {
    const result = computeLeadDays({
      baseDelays: base,
      hasBuyRule: true,
      sellerInfo: { delay: 3 },
      ignoreVendorLeadTime: true,
      companyDaysToPurchase: 4,
      bypassDelayDescription: false,
    });
    expect(result.delays).toEqual({ total_delay: 5, purchase_delay: 0, no_vendor_found_delay: 0 });
    expect(result.delayDescription).toEqual([
      { key: 'order_deadline', days: 4 },
      { key: 'days_to_purchase', days: 4 },
    ]);
  });

  test('bypassing the description keeps the delays only', () => {
    expect(
      computeLeadDays({
        baseDelays: base,
        hasBuyRule: true,
        sellerInfo: { delay: 3 },
        ignoreVendorLeadTime: false,
        companyDaysToPurchase: 4,
        bypassDelayDescription: true,
      }).delayDescription,
    ).toEqual([]);
  });
});

describe('supplierSearchPlan (_pick_supplier, stock_rule.py:393-411)', () => {
  test('the criteria drop constraints one by one', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(
      supplierSearchPlan({ partnerId: 1n, qty: 5, date, uomId: 2n, params: { force_uom: true } }),
    ).toEqual([
      { partnerId: 1n, quantity: 5, date, uomId: 2n, params: { force_uom: true } },
      { partnerId: 1n, quantity: null, date, uomId: 2n, params: { force_uom: true } },
      { partnerId: 1n, quantity: null, date: null, uomId: 2n, params: { force_uom: true } },
      { partnerId: 1n, quantity: null, date: null, uomId: null, params: { force_uom: true } },
      { partnerId: 1n, quantity: null, date: null, uomId: null, params: null },
    ]);
  });

  test('without a partner a last attempt matches any seller', () => {
    const plan = supplierSearchPlan({
      partnerId: null,
      qty: 5,
      date: null,
      uomId: null,
      params: null,
    });
    expect(plan).toHaveLength(6);
    expect(plan[5]).toEqual({
      partnerId: null,
      quantity: null,
      date: null,
      uomId: null,
      params: null,
    });
  });
});
