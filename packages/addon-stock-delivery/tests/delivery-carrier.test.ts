import { describe, expect, test } from 'bun:test';

import { computePackageWeights, planPackagesFromOrder, planPackagesFromPicking } from '../index';
import type { DeliveryCommodity, PackageTypeForPacking } from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/delivery_carrier.py
// (pinned 67611077d3ee), lines cited per describe. The package-split numbers
// mirror the Odoo test expectations of test_packing_delivery.py where they are
// pure (13.5 = 2.4 * 5 + 0.3 * 5 is the put-in-pack wizard, see
// put-in-pack.test.ts).

const packageType: PackageTypeForPacking = {
  packagingLength: 30,
  width: 20,
  height: 10,
  shipperPackageCode: 'BOX',
  baseWeight: 1,
  maxWeight: 10,
};

const commodity = (overrides: Partial<DeliveryCommodity> = {}): DeliveryCommodity => ({
  productId: 1n,
  qty: 3,
  realQty: 3,
  monetaryValue: 30,
  countryOfOrigin: 'VN',
  ...overrides,
});

describe('computePackageWeights (_get_packages_from_order, :131-140)', () => {
  test('full packages of max weight plus the remainder', () => {
    expect(computePackageWeights(10, 4)).toEqual([4, 4, 2]);
  });

  test('an exact multiple has no remainder package', () => {
    expect(computePackageWeights(8, 4)).toEqual([4, 4]);
  });

  test('a zero max weight puts everything in one package', () => {
    // :136 max_weight or total_weight + 1 -> no division by zero
    expect(computePackageWeights(10, 0)).toEqual([10]);
  });

  test('a zero total weight has no package', () => {
    expect(computePackageWeights(0, 4)).toEqual([]);
  });
});

describe('planPackagesFromOrder (_get_packages_from_order, :108-146)', () => {
  test('a zero total weight is an error', () => {
    // :132-134 raise UserError
    expect(
      planPackagesFromOrder({
        totalCost: 10,
        estimatedWeight: 0,
        defaultPackageType: { ...packageType, baseWeight: 0 },
        commodities: [],
        currencyId: 1n,
        orderId: 2n,
        companyId: 3n,
      }),
    ).toEqual({ kind: 'error', code: 'zeroWeight' });
  });

  test('one package keeps the cost and the commodities', () => {
    const plan = planPackagesFromOrder({
      totalCost: 20,
      estimatedWeight: 4,
      defaultPackageType: packageType,
      commodities: [commodity()],
      currencyId: 1n,
      orderId: 2n,
      companyId: 3n,
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages).toHaveLength(1);
    expect(plan.packages[0].weight).toBe(5);
    expect(plan.packages[0].totalCost).toBe(20);
    expect(plan.packages[0].commodities[0].qty).toBe(3);
    expect(plan.packages[0].commodities[0].monetaryValue).toBe(30);
  });

  test('the cost and commodities are split uniformly over the packages', () => {
    // :141-146 partial_cost = total_cost / len(package_weights), qty // len
    const plan = planPackagesFromOrder({
      totalCost: 10,
      estimatedWeight: 7,
      defaultPackageType: { ...packageType, maxWeight: 4 },
      commodities: [commodity()],
      currencyId: 1n,
      orderId: 2n,
      companyId: 3n,
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages.map((pkg) => pkg.weight)).toEqual([4, 4]);
    expect(plan.packages.map((pkg) => pkg.totalCost)).toEqual([5, 5]);
    expect(plan.packages[0].commodities[0].qty).toBe(1);
    expect(plan.packages[0].commodities[0].monetaryValue).toBe(15);
  });

  test('the context order weight overrides the computed weight', () => {
    // :129-131 order_weight or total_weight
    const plan = planPackagesFromOrder({
      totalCost: 0,
      estimatedWeight: 4,
      defaultPackageType: { ...packageType, maxWeight: 4 },
      orderWeight: 8,
      commodities: [],
      currencyId: null,
      orderId: null,
      companyId: null,
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages.map((pkg) => pkg.weight)).toEqual([4, 4]);
  });
});

describe('planPackagesFromPicking (_get_packages_from_picking, :148-205)', () => {
  const base = {
    estimatedWeight: 2,
    defaultPackageType: packageType,
    currencyId: 1n,
    pickingId: 5n,
  };

  test('a return picking is one package of estimated weight plus base weight', () => {
    // :153-159
    const plan = planPackagesFromPicking({
      ...base,
      isReturnPicking: true,
      returnCommodities: [commodity()],
      packages: [],
      bulk: null,
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages).toHaveLength(1);
    expect(plan.packages[0].weight).toBe(3);
  });

  test('a package uses its shipping weight, else its weight', () => {
    // :166-183 package.shipping_weight or package.weight
    const plan = planPackagesFromPicking({
      ...base,
      isReturnPicking: false,
      returnCommodities: [],
      packages: [
        {
          name: 'P1',
          packageType,
          shippingWeight: 5,
          weight: 3,
          commodities: [commodity()],
          totalCost: 12,
        },
        {
          name: 'P2',
          packageType,
          shippingWeight: 0,
          weight: 3,
          commodities: [],
          totalCost: 0,
        },
      ],
      bulk: null,
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages.map((pkg) => pkg.weight)).toEqual([5, 3]);
    expect(plan.packages.map((pkg) => pkg.name)).toEqual(['P1', 'P2']);
  });

  test('the bulk content is one more package named Bulk Content', () => {
    // :185-196
    const plan = planPackagesFromPicking({
      ...base,
      isReturnPicking: false,
      returnCommodities: [],
      packages: [],
      bulk: { weight: 7, commodities: [commodity()], totalCost: 4 },
    });
    expect(plan.kind).toBe('packages');
    if (plan.kind !== 'packages') return;
    expect(plan.packages).toHaveLength(1);
    expect(plan.packages[0].name).toBe('Bulk Content');
    expect(plan.packages[0].weight).toBe(7);
  });

  test('no package and no bulk is a zero weight error', () => {
    // :197-204
    expect(
      planPackagesFromPicking({
        ...base,
        isReturnPicking: false,
        returnCommodities: [],
        packages: [],
        bulk: null,
      }),
    ).toEqual({ kind: 'error', code: 'zeroWeight' });
  });
});
