// Odoo 20 source: odoo-old/addons/sale_purchase/models/sale_order_line.py.
// Odoo cases: addons/sale_purchase/tests/test_sale_purchase.py
// test_reconfirm_sale_order checks that a reconfirmed order does not
// regenerate its purchase line, and
// test_purchase_service_qty_increase_with_uom_conversion the quantity increase.
import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  classifyPurchaseQuantityIncrease,
  classifyQuantityChanges,
  computePurchaseOrderOrigin,
  computePurchaseServiceMatchError,
  computePurchaseServiceWarning,
  NO_VENDOR_MESSAGE_PREFIX,
  ORDERED_QUANTITY_DECREASED_TITLE,
  planPurchaseServiceGeneration,
} from '../index';

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

describe('computePurchaseServiceWarning (_onchange_service_product_uom_qty, :26-36)', () => {
  const base = {
    state: 'sale',
    productType: 'service',
    serviceTracking: 'subcontract',
    productUomQty: 2,
    originProductUomQty: 4,
    qtyDelivered: 0,
  } as const;

  test('decreasing the ordered quantity warns', () => {
    expect(computePurchaseServiceWarning(base)).toEqual({
      title: ORDERED_QUANTITY_DECREASED_TITLE,
      message:
        'You are decreasing the ordered quantity! Do not forget to manually update the purchase order if needed.',
    });
  });

  test('nothing when the delivered quantity is already above the new one', () => {
    expect(computePurchaseServiceWarning({ ...base, qtyDelivered: 3 })).toBeNull();
  });

  test('nothing when the quantity does not decrease', () => {
    expect(computePurchaseServiceWarning({ ...base, productUomQty: 4 })).toBeNull();
  });

  test('nothing outside a confirmed subcontracting service line', () => {
    expect(computePurchaseServiceWarning({ ...base, state: 'draft' })).toBeNull();
    expect(computePurchaseServiceWarning({ ...base, productType: 'consu' })).toBeNull();
    expect(computePurchaseServiceWarning({ ...base, serviceTracking: 'no' })).toBeNull();
  });
});

describe('classifyQuantityChanges (write, :51-69)', () => {
  const lines = [
    { id: 1n, currentQty: 2, isSubcontractService: true, hasPurchaseLines: true },
    { id: 2n, currentQty: 5, isSubcontractService: true, hasPurchaseLines: true },
    { id: 3n, currentQty: 2, isSubcontractService: true, hasPurchaseLines: false },
    { id: 4n, currentQty: 2, isSubcontractService: false, hasPurchaseLines: true },
  ];

  test('subcontracting lines with purchase lines split into increased and decreased', () => {
    const result = classifyQuantityChanges(lines, 4, 2);
    expect([...result.increased]).toEqual([[1n, 2]]);
    expect([...result.decreased]).toEqual([[2n, 5]]);
  });

  test('equal quantities at the given precision are unchanged', () => {
    const result = classifyQuantityChanges(
      [{ id: 1n, currentQty: 2.001, isSubcontractService: true, hasPurchaseLines: true }],
      2.002,
      2,
    );
    expect(result.increased.size).toBe(0);
    expect(result.decreased.size).toBe(0);
  });
});

describe('classifyPurchaseQuantityIncrease (_purchase_increase_ordered_qty, :99-112)', () => {
  test('a draft purchase line is updated in its UoM (test_purchase_service_qty_increase_with_uom_conversion)', () => {
    expect(
      classifyPurchaseQuantityIncrease({
        purchaseLineState: 'draft',
        newQty: 7,
        originQty: 5,
        saleUom: dozen,
        purchaseUom: unit,
        precisionDigits: 2,
      }),
    ).toEqual({ action: 'update', quantity: 84 });
  });

  test('a confirmed or cancelled purchase line creates a new one for the difference', () => {
    expect(
      classifyPurchaseQuantityIncrease({
        purchaseLineState: 'purchase',
        newQty: 7,
        originQty: 5,
        saleUom: dozen,
        purchaseUom: unit,
        precisionDigits: 2,
      }),
    ).toEqual({ action: 'create', quantity: 2 });
    expect(
      classifyPurchaseQuantityIncrease({
        purchaseLineState: 'cancel',
        newQty: 7,
        originQty: 5,
        saleUom: dozen,
        purchaseUom: unit,
        precisionDigits: 2,
      }),
    ).toEqual({ action: 'create', quantity: 2 });
  });

  test('another state or no purchase line does nothing', () => {
    expect(
      classifyPurchaseQuantityIncrease({
        purchaseLineState: 'done',
        newQty: 7,
        originQty: 5,
        saleUom: dozen,
        purchaseUom: unit,
        precisionDigits: 2,
      }),
    ).toEqual({ action: 'ignore', quantity: 0 });
    expect(
      classifyPurchaseQuantityIncrease({
        purchaseLineState: null,
        newQty: 7,
        originQty: 5,
        saleUom: dozen,
        purchaseUom: unit,
        precisionDigits: 2,
      }),
    ).toEqual({ action: 'ignore', quantity: 0 });
  });
});

describe('planPurchaseServiceGeneration (_purchase_service_generation, :287-298)', () => {
  test('only a subcontracting line without purchase lines generates (test_reconfirm_sale_order)', () => {
    expect(
      planPurchaseServiceGeneration({ serviceTracking: 'subcontract', purchaseLineCount: 0 }),
    ).toBe(true);
    expect(
      planPurchaseServiceGeneration({ serviceTracking: 'subcontract', purchaseLineCount: 1 }),
    ).toBe(false);
    expect(planPurchaseServiceGeneration({ serviceTracking: 'task', purchaseLineCount: 0 })).toBe(
      false,
    );
  });
});

describe('computePurchaseOrderOrigin (_purchase_service_create, :272-276)', () => {
  test('the sale order name is appended once', () => {
    expect(computePurchaseOrderOrigin('S00001', 'S00002')).toBe('S00001, S00002');
    expect(computePurchaseOrderOrigin('S00001, S00002', 'S00002')).toBe('S00001, S00002');
  });

  test('an empty origin keeps the split leading separator', () => {
    expect(computePurchaseOrderOrigin('', 'S00001')).toBe(', S00001');
  });
});

describe('computePurchaseServiceMatchError (_purchase_service_match_supplier, :214-219)', () => {
  test('a missing seller is a user error (test_no_supplier)', () => {
    expect(
      computePurchaseServiceMatchError({ hasSeller: false, productDisplayName: 'Service' }),
    ).toBe(`${NO_VENDOR_MESSAGE_PREFIX}Service. Please define a vendor for this product.`);
  });

  test('a seller is fine', () => {
    expect(
      computePurchaseServiceMatchError({ hasSeller: true, productDisplayName: 'Service' }),
    ).toBeNull();
  });
});
