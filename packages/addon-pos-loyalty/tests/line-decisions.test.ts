import { describe, expect, test } from 'bun:test';

import {
  canBeMergedWith,
  getLineDiscountablePrice,
  getPaymentProgramBalance,
  isGlobalDiscountApplicable,
  isItemCountExcludedLine,
  isRefund,
  isSaleDisallowed,
  isServiceFeeApplicable,
} from '../index';

// Odoo 20 source: pos_loyalty/static/src/app/models/pos_order.js:266-323 and
// pos_order_line.js:43-169.

describe('isSaleDisallowed (pos_order.js:266-278)', () => {
  test('a payment trigger is allowed even on a refund', () => {
    expect(isSaleDisallowed({ isPaymentTrigger: true, baseDisallowed: true })).toBe(false);
    expect(isSaleDisallowed({ isPaymentTrigger: false, baseDisallowed: true })).toBe(true);
    expect(isSaleDisallowed({ isPaymentTrigger: false, baseDisallowed: false })).toBe(false);
  });
});

describe('_isItemCountExcludedLine (pos_order.js:280-282)', () => {
  test('reward lines are not items', () => {
    expect(isItemCountExcludedLine({ baseExcluded: false, isRewardLine: true })).toBe(true);
    expect(isItemCountExcludedLine({ baseExcluded: true, isRewardLine: false })).toBe(true);
    expect(isItemCountExcludedLine({ baseExcluded: false, isRewardLine: false })).toBe(false);
  });
});

describe('getLineDiscountablePrice (pos_order.js:315-323)', () => {
  test('a recorded discount price wins over the line price', () => {
    expect(
      getLineDiscountablePrice({
        uuid: 'a',
        recordedPrices: new Map([['a', 7]]),
        linePriceIncl: 10,
      }),
    ).toBe(7);
    expect(
      getLineDiscountablePrice({
        uuid: 'b',
        recordedPrices: new Map([['a', 7]]),
        linePriceIncl: 10,
      }),
    ).toBe(10);
    expect(
      getLineDiscountablePrice({ uuid: 'b', recordedPrices: new Map(), linePriceIncl: null }),
    ).toBe(0);
  });
});

describe('getPaymentProgramBalance (pos_order_line.js:43-51)', () => {
  test('only a payment program reward line reports the card balance', () => {
    expect(
      getPaymentProgramBalance({
        isRewardLine: true,
        cardProgramIsPaymentProgram: true,
        cardPoints: 25,
      }),
    ).toBe(25);
    expect(
      getPaymentProgramBalance({
        isRewardLine: true,
        cardProgramIsPaymentProgram: false,
        cardPoints: 25,
      }),
    ).toBeUndefined();
    expect(
      getPaymentProgramBalance({
        isRewardLine: false,
        cardProgramIsPaymentProgram: true,
        cardPoints: 25,
      }),
    ).toBeUndefined();
  });
});

describe('canBeMergedWith (pos_order_line.js:103-107)', () => {
  test('payment program lines never merge', () => {
    expect(
      canBeMergedWith({
        isPaymentProgramLine: true,
        otherIsPaymentProgramLine: false,
        baseCanMerge: true,
      }),
    ).toBe(false);
    expect(
      canBeMergedWith({
        isPaymentProgramLine: false,
        otherIsPaymentProgramLine: true,
        baseCanMerge: true,
      }),
    ).toBe(false);
    expect(
      canBeMergedWith({
        isPaymentProgramLine: false,
        otherIsPaymentProgramLine: false,
        baseCanMerge: true,
      }),
    ).toBe(true);
    expect(
      canBeMergedWith({
        isPaymentProgramLine: false,
        otherIsPaymentProgramLine: false,
        baseCanMerge: false,
      }),
    ).toBe(false);
  });
});

describe('isGlobalDiscountApplicable (pos_order_line.js:121-132)', () => {
  test('gift card and eWallet reward lines are not discounted globally', () => {
    const base = { isRewardLine: true, baseApplicable: true };
    expect(isGlobalDiscountApplicable({ ...base, programType: 'gift_card' })).toBe(false);
    expect(isGlobalDiscountApplicable({ ...base, programType: 'ewallet' })).toBe(false);
    expect(isGlobalDiscountApplicable({ ...base, programType: 'loyalty' })).toBe(true);
    expect(
      isGlobalDiscountApplicable({
        isRewardLine: false,
        programType: 'gift_card',
        baseApplicable: true,
      }),
    ).toBe(true);
    expect(
      isGlobalDiscountApplicable({ ...base, programType: 'loyalty', baseApplicable: false }),
    ).toBe(false);
  });
});

describe('isServiceFeeApplicable (pos_order_line.js:134-151)', () => {
  const base = {
    paymentProgramId: null,
    isRewardLine: false,
    rewardType: null,
    serviceFeeType: null,
    serviceFeeBasedOn: null,
    baseApplicable: true,
  };
  test('a payment instrument line pays no fee', () => {
    expect(isServiceFeeApplicable({ ...base, paymentProgramId: 3n })).toBe(false);
  });
  test('a discount reward joins only a percentage post-discount fee', () => {
    const discount = { ...base, isRewardLine: true, rewardType: 'discount' };
    expect(
      isServiceFeeApplicable({
        ...discount,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: 'post_discount',
      }),
    ).toBe(true);
    expect(
      isServiceFeeApplicable({
        ...discount,
        serviceFeeType: 'percent',
        serviceFeeBasedOn: 'pre_discount',
      }),
    ).toBe(false);
    expect(
      isServiceFeeApplicable({
        ...discount,
        serviceFeeType: 'fixed',
        serviceFeeBasedOn: 'post_discount',
      }),
    ).toBe(false);
  });
  test('other lines defer to the base decision', () => {
    expect(isServiceFeeApplicable(base)).toBe(true);
    expect(isServiceFeeApplicable({ ...base, baseApplicable: false })).toBe(false);
  });
});

describe('isRefund (pos_order_line.js:168-169)', () => {
  test('a reward line is never a refund', () => {
    expect(isRefund({ baseIsRefund: true, isRewardLine: false })).toBe(true);
    expect(isRefund({ baseIsRefund: true, isRewardLine: true })).toBe(false);
    expect(isRefund({ baseIsRefund: false, isRewardLine: false })).toBe(false);
  });
});
