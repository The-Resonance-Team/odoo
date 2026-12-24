import { describe, expect, test } from 'bun:test';

import {
  checkPackageMaxWeight,
  computePutInPackShippingWeight,
  mergePutInPackContext,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/wizard/stock_put_in_pack.py
// (pinned 67611077d3ee), lines cited per describe. The numbers are the Odoo
// test expectations of test_packing_delivery.py and
// test_delivery_picking_batch.py (shipping weights are pure arithmetic over
// quantities and product weights).

describe('computePutInPackShippingWeight (_compute_shipping_weight, :16-32)', () => {
  test('move line weights are added: 2.4 * 5 + 0.3 * 5 = 13.5', () => {
    // test_put_in_pack_weight_wizard
    expect(
      computePutInPackShippingWeight({
        packageTypeBaseWeight: null,
        resultPackageTypeBaseWeight: null,
        resultPackageShippingWeight: null,
        moveLines: [
          { qty: 5, productWeight: 2.4 },
          { qty: 5, productWeight: 0.3 },
        ],
        packages: [],
      }),
    ).toBeCloseTo(13.5);
  });

  test('the package type base weight is added first: 1 + 1 + 1 = 3', () => {
    // test_batch_picking_pack_shipping_weight_compute
    expect(
      computePutInPackShippingWeight({
        packageTypeBaseWeight: 1,
        resultPackageTypeBaseWeight: null,
        resultPackageShippingWeight: null,
        moveLines: [
          { qty: 1, productWeight: 1 },
          { qty: 1, productWeight: 1 },
        ],
        packages: [],
      }),
    ).toBe(3);
  });

  test('the selected packages are added: 15 + 3 = 18', () => {
    // test_pack_in_pack_weight_wizard: packing both packages
    expect(
      computePutInPackShippingWeight({
        packageTypeBaseWeight: null,
        resultPackageTypeBaseWeight: null,
        resultPackageShippingWeight: null,
        moveLines: [],
        packages: [{ shippingWeight: 15 }, { shippingWeight: 3 }],
      }),
    ).toBe(18);
  });

  test('an existing result package contributes its base and shipping weight', () => {
    // :20-25 result_package_id.package_type_id.base_weight + shipping_weight
    expect(
      computePutInPackShippingWeight({
        packageTypeBaseWeight: null,
        resultPackageTypeBaseWeight: 1,
        resultPackageShippingWeight: 2,
        moveLines: [{ qty: 5, productWeight: 2.4 }],
        packages: [],
      }),
    ).toBeCloseTo(15);
  });

  test('the package type base weight wins over the existing package', () => {
    // :20 package_type_id.base_weight or result_package_id.package_type_id.base_weight or 0.0
    expect(
      computePutInPackShippingWeight({
        packageTypeBaseWeight: 2,
        resultPackageTypeBaseWeight: 1,
        resultPackageShippingWeight: null,
        moveLines: [],
        packages: [],
      }),
    ).toBe(2);
  });
});

describe('checkPackageMaxWeight (_onchange_package_type_weight, :34-47)', () => {
  const base = {
    packageCarrierType: 'ups',
    maxWeight: 10,
    shippingWeight: 11,
    hasPackageType: true,
  };

  test('an exceeded maximum warns with the package type message', () => {
    // :39-41 package_type_id message
    expect(checkPackageMaxWeight(base)).toEqual({
      title: 'packageTooHeavy',
      message: 'exceedsPackageType',
    });
  });

  test('the existing package message is used without a package type', () => {
    // :42-44 result_package_id message
    expect(checkPackageMaxWeight({ ...base, hasPackageType: false })).toEqual({
      title: 'packageTooHeavy',
      message: 'exceedsExistingPackageType',
    });
  });

  test('no carrier type, no maximum or a weight under it does not warn', () => {
    // :38 if package_carrier_type and max_weight and shipping_weight > max_weight
    expect(checkPackageMaxWeight({ ...base, packageCarrierType: null })).toBeNull();
    expect(checkPackageMaxWeight({ ...base, maxWeight: 0 })).toBeNull();
    expect(checkPackageMaxWeight({ ...base, shippingWeight: 10 })).toBeNull();
  });
});

describe('mergePutInPackContext (_get_put_in_pack_context, :49-55)', () => {
  test('the shipping weight joins the context only with a carrier type', () => {
    // :52-54 if self.package_carrier_type
    expect(mergePutInPackContext({ active_id: 1 }, 12, 'ups')).toEqual({
      active_id: 1,
      weight: 12,
    });
    expect(mergePutInPackContext({ active_id: 1 }, 12, null)).toEqual({ active_id: 1 });
  });
});
