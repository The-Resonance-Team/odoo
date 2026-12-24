import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeBuyRouteInfo,
  computeResupplyAvailability,
  isBuyRoute,
  isResupplyRules,
  type BuyRouteInfoInput,
  type SellerInfo,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/report/mrp_report_bom_structure.py.
// Odoo cases: test_purchase_mrp_flow.py test_bom_report_vendor_quantities
// (:936-1014) and test_bom_report_incoming_po2 (:835-875).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const buyRule = { action: 'buy', routeDisplayName: 'Buy' };
const manufactureRule = { action: 'manufacture', routeDisplayName: 'Manufacture' };

const seller: SellerInfo = {
  uom: unit,
  partnerDisplayName: 'Partner A',
  delay: 5,
  minQty: 5,
  supplierinfoId: 70n,
};

function routeInfoInput(overrides: Partial<BuyRouteInfoInput> = {}): BuyRouteInfoInput {
  return {
    rules: [buyRule],
    rulesDelay: 1,
    hasSellerIds: true,
    sellerInfo: seller,
    fallbackSellerInfo: null,
    parentBomCompanyDaysToPurchase: 2,
    productUom: unit,
    quantity: 3,
    productUnitDigits: 2,
    ...overrides,
  };
}

describe('isBuyRoute (mrp_report_bom_structure.py:40-42)', () => {
  test('needs a buy rule and a seller', () => {
    expect(isBuyRoute([buyRule], true)).toBe(true);
    expect(isBuyRoute([buyRule], false)).toBe(false);
    expect(isBuyRoute([manufactureRule], true)).toBe(false);
  });
});

describe('computeBuyRouteInfo (mrp_report_bom_structure.py:11-34)', () => {
  test('the lead time adds the rules and purchase days', () => {
    const info = computeBuyRouteInfo(routeInfoInput());
    expect(info).toEqual({
      routeType: 'buy',
      routeName: 'Buy',
      routeDetail: 'Partner A',
      leadTime: 8,
      supplierDelay: 8,
      supplierinfoId: 70n,
      routeAlert: true,
      qtyChecked: 3,
    });
  });

  test('enough quantity clears the minimum quantity alert', () => {
    expect(computeBuyRouteInfo(routeInfoInput({ quantity: 5 }))?.routeAlert).toBe(false);
    expect(computeBuyRouteInfo(routeInfoInput({ quantity: 4 }))?.routeAlert).toBe(true);
  });

  test('the quantity is checked in the seller UoM', () => {
    // 1 unit is 1/12 dozen, below a minimum of 1 dozen.
    const info = computeBuyRouteInfo(
      routeInfoInput({ quantity: 1, sellerInfo: { ...seller, uom: dozen, minQty: 1 } }),
    );
    expect(info?.routeAlert).toBe(true);
    expect(
      computeBuyRouteInfo(
        routeInfoInput({ quantity: 12, sellerInfo: { ...seller, uom: dozen, minQty: 1 } }),
      )?.routeAlert,
    ).toBe(false);
  });

  test('the no-quantity seller is the fallback', () => {
    const fallback = { ...seller, partnerDisplayName: 'Partner B', delay: 2 };
    const info = computeBuyRouteInfo(
      routeInfoInput({
        sellerInfo: null,
        fallbackSellerInfo: fallback,
        rulesDelay: 0,
        parentBomCompanyDaysToPurchase: null,
      }),
    );
    expect(info?.routeDetail).toBe('Partner B');
    expect(info?.leadTime).toBe(2);
  });

  test('no buy route or no seller keeps the base route info', () => {
    expect(computeBuyRouteInfo(routeInfoInput({ rules: [manufactureRule] }))).toBeNull();
    expect(
      computeBuyRouteInfo(routeInfoInput({ sellerInfo: null, fallbackSellerInfo: null })),
    ).toBeNull();
  });
});

describe('isResupplyRules (mrp_report_bom_structure.py:36-38)', () => {
  test('a buy rule makes the rules a resupply', () => {
    expect(isResupplyRules(true, [])).toBe(true);
    expect(isResupplyRules(false, [buyRule])).toBe(true);
    expect(isResupplyRules(false, [manufactureRule])).toBe(false);
  });
});

describe('computeResupplyAvailability (mrp_report_bom_structure.py:44-48)', () => {
  test('a buy route is expected after the supplier delay', () => {
    expect(
      computeResupplyAvailability(
        { routeType: 'buy', supplierDelay: 4 },
        { state: 'available', delay: 0 },
      ),
    ).toEqual({ state: 'expected', delay: 4 });
  });

  test('other routes keep the base availability', () => {
    expect(
      computeResupplyAvailability({ routeType: 'manufacture' }, { state: 'unavailable', delay: 3 }),
    ).toEqual({ state: 'unavailable', delay: 3 });
  });
});
