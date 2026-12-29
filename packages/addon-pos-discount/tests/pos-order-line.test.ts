import { describe, expect, test } from 'bun:test';

import {
  isDiscountLine,
  isGlobalDiscountApplicable,
  isServiceFeeApplicable,
  isValidForRefund,
} from '../index';

describe('isDiscountLine', () => {
  // pos_order_line.js:26-31: module_pos_discount and product id match config discount product.
  test('requires the module and the configured product id', () => {
    const config = { modulePosDiscount: true, discountProductId: 50 };
    expect(isDiscountLine(50, config)).toBe(true);
    expect(isDiscountLine(51, config)).toBe(false);
    expect(isDiscountLine(50, { ...config, modulePosDiscount: false })).toBe(false);
    expect(isDiscountLine(50, { ...config, discountProductId: null })).toBe(false);
  });
});

describe('isGlobalDiscountApplicable', () => {
  // pos_order_line.js:10-24: exclude tip, discount and service-fee lines.
  const config = { modulePosDiscount: true, discountProductId: 50, tipProductId: 60 };

  test('ordinary product lines apply', () => {
    expect(isGlobalDiscountApplicable({ productId: 10, config, isServiceFeeLine: false })).toBe(
      true,
    );
  });

  test('tip and discount product lines do not apply', () => {
    expect(isGlobalDiscountApplicable({ productId: 60, config, isServiceFeeLine: false })).toBe(
      false,
    );
    expect(isGlobalDiscountApplicable({ productId: 50, config, isServiceFeeLine: false })).toBe(
      false,
    );
  });

  test('service fee lines do not apply even without matching products', () => {
    expect(isGlobalDiscountApplicable({ productId: 10, config, isServiceFeeLine: true })).toBe(
      false,
    );
    expect(
      isGlobalDiscountApplicable({
        productId: 10,
        config: { modulePosDiscount: false, discountProductId: null },
        isServiceFeeLine: false,
      }),
    ).toBe(true);
  });
});

describe('isValidForRefund', () => {
  // pos_order_line.js:33-35: base validity and not a discount line.
  test('discount lines are never valid for refund', () => {
    expect(isValidForRefund(true, false)).toBe(true);
    expect(isValidForRefund(true, true)).toBe(false);
    expect(isValidForRefund(false, false)).toBe(false);
    expect(isValidForRefund(false, true)).toBe(false);
  });
});

describe('isServiceFeeApplicable', () => {
  // pos_order_line.js:37-51 and the PosDiscountServiceFeePresetSwitchTour scenario:
  // a discount joins only a percent fee based on post_discount.
  test('non-discount lines defer to the base applicability', () => {
    expect(
      isServiceFeeApplicable({
        baseApplicable: true,
        isDiscountLine: false,
        serviceFeeType: 'fixed',
        serviceFeeBasedOn: 'pre_discount',
      }),
    ).toBe(true);
    expect(isServiceFeeApplicable({ baseApplicable: false, isDiscountLine: false })).toBe(false);
  });

  test('discount lines apply only to a percent fee based on post_discount', () => {
    const base = { baseApplicable: true, isDiscountLine: true };
    expect(
      isServiceFeeApplicable({
        ...base,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: 'post_discount',
      }),
    ).toBe(true);
    expect(
      isServiceFeeApplicable({
        ...base,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: 'pre_discount',
      }),
    ).toBe(false);
    expect(
      isServiceFeeApplicable({
        ...base,
        serviceFeeType: 'fixed',
        serviceFeeBasedOn: 'post_discount',
      }),
    ).toBe(false);
    expect(
      isServiceFeeApplicable({
        ...base,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: null,
      }),
    ).toBe(false);
    expect(
      isServiceFeeApplicable({
        baseApplicable: false,
        isDiscountLine: true,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: 'post_discount',
      }),
    ).toBe(false);
  });
});
