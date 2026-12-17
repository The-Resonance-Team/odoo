// Odoo 20 source: odoo-old/addons/sale_purchase/models/product_template.py.
// Odoo case: addons/sale_purchase/tests/test_sale_purchase.py
// test_copy_service_tracking_subcontract copies a subcontracting service and
// asserts the copy is not subcontracted because its vendors are not copied.
import { describe, expect, test } from 'bun:test';

import {
  checkVendorForSubcontract,
  computeCopiedServiceTracking,
  computePurchaseOk,
  computeServiceTracking,
  getSaleableTrackingTypes,
  SUBCONTRACT_VENDOR_REQUIRED,
} from '../index';

describe('computePurchaseOk (_compute_purchase_ok, :15-18)', () => {
  test('a subcontracting service is always purchasable', () => {
    expect(computePurchaseOk({ purchaseOk: false, serviceTracking: 'subcontract' })).toBe(true);
  });

  test('other services keep the base result', () => {
    expect(computePurchaseOk({ purchaseOk: false, serviceTracking: 'no' })).toBe(false);
    expect(computePurchaseOk({ purchaseOk: true, serviceTracking: 'no' })).toBe(true);
  });
});

describe('computeServiceTracking (_compute_service_tracking, :20-23)', () => {
  test('subcontracting survives only when purchasable and not reinvoiced', () => {
    expect(
      computeServiceTracking({
        serviceTracking: 'subcontract',
        purchaseOk: true,
        reinvoicePolicy: 'no',
      }),
    ).toBe('subcontract');
  });

  test('a non-purchasable product loses the subcontracting', () => {
    expect(
      computeServiceTracking({
        serviceTracking: 'subcontract',
        purchaseOk: false,
        reinvoicePolicy: 'no',
      }),
    ).toBe('no');
  });

  test('a reinvoiced product loses the subcontracting', () => {
    expect(
      computeServiceTracking({
        serviceTracking: 'subcontract',
        purchaseOk: true,
        reinvoicePolicy: 'order',
      }),
    ).toBe('no');
  });

  test('another tracking is untouched', () => {
    expect(
      computeServiceTracking({
        serviceTracking: 'task',
        purchaseOk: false,
        reinvoicePolicy: 'order',
      }),
    ).toBe('task');
  });
});

describe('getSaleableTrackingTypes (_get_saleable_tracking_types, :25-27)', () => {
  test('subcontract is appended to the base types', () => {
    expect(getSaleableTrackingTypes(['no', 'task'])).toEqual(['no', 'task', 'subcontract']);
  });
});

describe('computeCopiedServiceTracking (copy_data, :42-48)', () => {
  test('a copied subcontracting service without vendors is not subcontracted (test_copy_service_tracking_subcontract)', () => {
    expect(
      computeCopiedServiceTracking({ serviceTracking: 'subcontract', hasSellerIds: false }),
    ).toBe('no');
  });

  test('copied vendors keep the tracking', () => {
    expect(
      computeCopiedServiceTracking({ serviceTracking: 'subcontract', hasSellerIds: true }),
    ).toBe('subcontract');
  });

  test('another tracking is untouched', () => {
    expect(computeCopiedServiceTracking({ serviceTracking: 'task', hasSellerIds: false })).toBe(
      'task',
    );
  });
});

describe('checkVendorForSubcontract (_check_vendor_for_service_tracking_subcontract, :55-57)', () => {
  test('no vendor is a validation error (test_no_supplier)', () => {
    expect(checkVendorForSubcontract(0)).toBe(SUBCONTRACT_VENDOR_REQUIRED);
  });

  test('a vendor is valid', () => {
    expect(checkVendorForSubcontract(1)).toBeNull();
  });
});
