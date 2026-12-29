import { describe, expect, test } from 'bun:test';

import {
  computeSubcontractQuantities,
  computeSubcontractResupply,
  needSpecialRules,
  selectSubcontractRouteInfo,
  shouldUseSubcontractingRules,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/report/mrp_report_bom_structure.py.

const unit = { id: 1n, factor: 1 };
const double = { id: 2n, factor: 2 };

describe('subcontracting special rules', () => {
  // _need_special_rules, mrp_report_bom_structure.py:129-134.
  test('a component of a subcontracting parent has special rules', () => {
    expect(
      needSpecialRules({
        parentBomPresent: true,
        parentProductPresent: true,
        parentInfoRouteType: 'subcontract',
        base: false,
      }),
    ).toBe(true);
    expect(
      needSpecialRules({
        parentBomPresent: true,
        parentProductPresent: true,
        parentInfoRouteType: 'buy',
        base: false,
      }),
    ).toBe(false);
    expect(
      needSpecialRules({
        parentBomPresent: false,
        parentProductPresent: false,
        parentInfoRouteType: null,
        base: true,
      }),
    ).toBe(true);
  });

  // _find_special_rules, mrp_report_bom_structure.py:136-147.
  test('found resupply rules replace the base rules for a subcontracting parent', () => {
    const base = {
      parentBomPresent: true,
      parentProductPresent: true,
      parentInfoRouteType: 'subcontract',
      foundRulesCount: 1,
      isResupplyRules: true,
    };
    expect(shouldUseSubcontractingRules(base)).toBe(true);
    expect(shouldUseSubcontractingRules({ ...base, isResupplyRules: false })).toBe(false);
    expect(shouldUseSubcontractingRules({ ...base, foundRulesCount: 0 })).toBe(false);
    expect(shouldUseSubcontractingRules({ ...base, parentInfoRouteType: 'buy' })).toBe(false);
    expect(shouldUseSubcontractingRules({ ...base, parentBomPresent: false })).toBe(false);
  });

  // _format_route_info, mrp_report_bom_structure.py:149-172.
  test('a buy rule on a subcontract BoM formats the seller route', () => {
    const result = selectSubcontractRouteInfo({
      rules: [{ action: 'buy', routeDisplayName: 'Buy' }],
      bomType: 'subcontract',
      bomId: 41n,
      seller: { partnerDisplayName: 'Vendor', minQty: 5, supplierinfoId: 81n },
      qtySupplierUom: 4,
      compareToMinQty: -1,
      rulesDelay: 3,
      quantity: 4,
    });
    expect(result).toEqual({
      routeType: 'subcontract',
      routeName: 'Buy',
      routeDetail: 'Vendor',
      leadTime: 3,
      supplierinfoId: 81n,
      routeAlert: true,
      qtyChecked: 4,
      bomId: 41n,
    });
  });

  test('without a subcontract buy rule or seller the base route info is kept', () => {
    const base = {
      rules: [{ action: 'buy', routeDisplayName: 'Buy' }],
      bomType: 'subcontract',
      bomId: 41n,
      seller: { partnerDisplayName: 'Vendor', minQty: 5, supplierinfoId: 81n },
      qtySupplierUom: 4,
      compareToMinQty: 1,
      rulesDelay: 3,
      quantity: 4,
    };
    expect(selectSubcontractRouteInfo({ ...base, seller: null })).toBeNull();
    expect(selectSubcontractRouteInfo({ ...base, bomType: 'normal' })).toBeNull();
    expect(
      selectSubcontractRouteInfo({
        ...base,
        rules: [{ action: 'pull', routeDisplayName: 'Manufacture' }],
      }),
    ).toBeNull();
    expect(selectSubcontractRouteInfo(base)?.routeAlert).toBe(false);
  });
});

describe('subcontracting quantities and resupply', () => {
  // _get_quantities_info, mrp_report_bom_structure.py:174-195.
  test('the product quantities are converted to the BoM UoM at the subcontracting location', () => {
    expect(
      computeSubcontractQuantities({
        productFreeQty: 3,
        productQtyAvailable: 5,
        productUom: unit,
        bomUom: double,
        subcontractingLocationId: 12n,
        digits: 2,
      }),
    ).toEqual({ subcontractFreeQty: 1.5, subcontractQtyOnHand: 2.5, stockLoc: 'subcontract_12' });
    expect(
      computeSubcontractQuantities({
        productFreeQty: -3,
        productQtyAvailable: -5,
        productUom: unit,
        bomUom: double,
        subcontractingLocationId: 12n,
        digits: 2,
      }),
    ).toEqual({ subcontractFreeQty: 0, subcontractQtyOnHand: -2.5, stockLoc: 'subcontract_12' });
  });

  // _get_resupply_availability, mrp_report_bom_structure.py:197-214.
  test('a non-subcontract route keeps the base availability', () => {
    expect(
      computeSubcontractResupply({
        routeType: 'buy',
        baseState: 'estimated',
        baseDelay: 4,
        maxComponentDelay: 3,
        vendorLeadTime: 5,
        manufactureLeadTime: 4,
        bomDaysToPrepareMo: 1,
        routeLeadTime: 10,
      }),
    ).toEqual({ state: 'estimated', delay: 4, leadTime: 10, manufactureDelay: null });
  });

  test('an unresolved component makes the subcontract route unavailable', () => {
    expect(
      computeSubcontractResupply({
        routeType: 'subcontract',
        baseState: 'estimated',
        baseDelay: 4,
        maxComponentDelay: null,
        vendorLeadTime: 5,
        manufactureLeadTime: 4,
        bomDaysToPrepareMo: 1,
        routeLeadTime: 10,
      }),
    ).toEqual({ state: 'unavailable', delay: null, leadTime: 10, manufactureDelay: null });
  });

  test('the subcontract lead time is the vendor or manufacture delay plus the slowest component', () => {
    expect(
      computeSubcontractResupply({
        routeType: 'subcontract',
        baseState: 'estimated',
        baseDelay: 2,
        maxComponentDelay: 3,
        vendorLeadTime: 5,
        manufactureLeadTime: 4,
        bomDaysToPrepareMo: 1,
        routeLeadTime: 10,
      }),
    ).toEqual({ state: 'estimated', delay: 10, leadTime: 15, manufactureDelay: 15 });
    expect(
      computeSubcontractResupply({
        routeType: 'subcontract',
        baseState: 'estimated',
        baseDelay: null,
        maxComponentDelay: 0,
        vendorLeadTime: 2,
        manufactureLeadTime: 5,
        bomDaysToPrepareMo: 1,
        routeLeadTime: 10,
      }),
    ).toEqual({ state: 'estimated', delay: 5, leadTime: 16, manufactureDelay: 15 });
  });
});
