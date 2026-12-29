import { describe, expect, test } from 'bun:test';

import { buildDeliveryCommodity, buildDeliveryPackage } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/delivery_request_objects.py
// (pinned 67611077d3ee), lines cited per describe.

const packageType = {
  packagingLength: 30,
  width: 20,
  height: 10,
  shipperPackageCode: 'BOX',
};

describe('buildDeliveryCommodity (DeliveryCommodity.__init__, :24-31)', () => {
  test('the amount is qty and the unrounded quantity is real_qty', () => {
    expect(
      buildDeliveryCommodity({
        productId: 7n,
        amount: 3,
        monetaryValue: 12.5,
        countryOfOrigin: 'VN',
        unroundedQuantity: 2.6,
      }),
    ).toEqual({
      productId: 7n,
      qty: 3,
      realQty: 2.6,
      monetaryValue: 12.5,
      countryOfOrigin: 'VN',
    });
  });

  test('an unset or falsy unrounded quantity falls back to the amount', () => {
    // :30 real_qty = unrounded_quantity or amount
    const base = { productId: 1n, amount: 3, monetaryValue: 0, countryOfOrigin: null };
    expect(buildDeliveryCommodity(base).realQty).toBe(3);
    expect(buildDeliveryCommodity({ ...base, unroundedQuantity: 0 }).realQty).toBe(3);
  });
});

describe('buildDeliveryPackage (DeliveryPackage.__init__, :3-22)', () => {
  test('dimensions come from the package type and the shipper code is kept', () => {
    const pkg = buildDeliveryPackage({ weight: 4.5, packageType });
    expect(pkg.dimension).toEqual({ length: 30, width: 20, height: 10 });
    expect(pkg.packagingType).toBe('BOX');
    expect(pkg.weight).toBe(4.5);
  });

  test('defaults match the Odoo constructor arguments', () => {
    // :5 name=None, total_cost=0, currency=None, picking=False, order=False
    const pkg = buildDeliveryPackage({
      weight: 1,
      packageType: { ...packageType, shipperPackageCode: null },
    });
    expect(pkg.commodities).toEqual([]);
    expect(pkg.name).toBeNull();
    expect(pkg.totalCost).toBe(0);
    expect(pkg.currencyId).toBeNull();
    expect(pkg.pickingId).toBeNull();
    expect(pkg.orderId).toBeNull();
    expect(pkg.companyId).toBeNull();
    expect(pkg.packagingType).toBeNull();
  });

  test('the company is the order company when an order is set', () => {
    // :9 company_id = order and order.company_id or picking and picking.company_id
    const pkg = buildDeliveryPackage({
      weight: 1,
      packageType,
      orderId: 10n,
      orderCompanyId: 100n,
      pickingId: 20n,
      pickingCompanyId: 200n,
    });
    expect(pkg.companyId).toBe(100n);
    expect(pkg.orderId).toBe(10n);
    expect(pkg.pickingId).toBe(20n);
  });

  test('without an order the company is the picking company', () => {
    const pkg = buildDeliveryPackage({
      weight: 1,
      packageType,
      pickingId: 20n,
      pickingCompanyId: 200n,
    });
    expect(pkg.companyId).toBe(200n);
  });

  test('a falsy order company falls back to the picking company', () => {
    // Python: order and order.company_id or picking and picking.company_id
    const pkg = buildDeliveryPackage({
      weight: 1,
      packageType,
      orderId: 10n,
      orderCompanyId: null,
      pickingId: 20n,
      pickingCompanyId: 200n,
    });
    expect(pkg.companyId).toBe(200n);
  });
});
