import { describe, expect, test } from 'bun:test';

import {
  computePromoBarcode,
  countsForPoints,
  getPosOrderPoints,
  inDomain,
  isFulfilled,
  qualifyingLines,
  shouldInvalidateRuleCache,
} from '../index';
import type { RuleInput, RuleLine } from '../index';

// Odoo 20 source: addons/pos_loyalty/models/loyalty_rule.py and its JS mirror
// static/src/app/models/loyalty_rule.js. Expected values are transcribed from
// tests/test_pos_loyalty_points.py, tests/test_loyalty_mirror.py and the source.

function line(overrides: Partial<RuleLine> = {}): RuleLine {
  return {
    productId: 1n,
    qty: 1,
    priceSubtotal: 100,
    priceSubtotalIncl: 100,
    isRewardLine: false,
    isTipLine: false,
    ...overrides,
  };
}

function rule(overrides: Partial<RuleInput> = {}): RuleInput {
  return {
    id: 1n,
    programId: 10n,
    programIsNominative: false,
    programPricelistIds: [],
    mode: 'auto',
    code: null,
    minimumQty: 0,
    minimumAmount: 0,
    minimumAmountTaxMode: 'incl',
    anyProduct: true,
    validProductIds: [],
    rewardPointAmount: 1,
    rewardPointMode: 'money',
    ...overrides,
  };
}

function order(lines: RuleLine[], overrides: Partial<Parameters<typeof isFulfilled>[1]> = {}) {
  return {
    appliedCodes: [],
    partnerId: null,
    isRefund: false,
    pricelistId: null,
    lines,
    ...overrides,
  };
}

describe('_in_domain, _counts_for_points and _qualifying_lines (loyalty_rule.py:70-95)', () => {
  test('an unrestricted rule matches everything, a restricted one only its products', () => {
    expect(inDomain({ anyProduct: true, validProductIds: [] }, null)).toBe(true);
    expect(inDomain({ anyProduct: false, validProductIds: [1n, 2n] }, 2n)).toBe(true);
    expect(inDomain({ anyProduct: false, validProductIds: [1n] }, 3n)).toBe(false);
    expect(inDomain({ anyProduct: false, validProductIds: [1n] }, null)).toBe(false);
  });

  test('combo children and tips do not count for points', () => {
    expect(countsForPoints({ isTipLine: false })).toBe(true);
    expect(countsForPoints({ comboParentId: 4n, isTipLine: false })).toBe(false);
    expect(countsForPoints({ isTipLine: true })).toBe(false);
  });

  test('qualifying lines are non-reward, counted and in the product domain', () => {
    const lines = [
      line({ productId: 1n }),
      line({ productId: 2n }),
      line({ productId: 1n, isRewardLine: true }),
      line({ productId: 1n, comboParentId: 9n }),
      line({ productId: 1n, isTipLine: true }),
    ];
    expect(
      qualifyingLines(lines, { anyProduct: false, validProductIds: [1n] }).map((l) => l.productId),
    ).toEqual([1n]);
    expect(qualifyingLines(lines, { anyProduct: true, validProductIds: [] }).length).toBe(2);
  });
});

describe('_is_fulfilled (loyalty_rule.py:97-120)', () => {
  test('minimum quantity and amount gate the rule', () => {
    const base = rule({ minimumQty: 2, minimumAmount: 50 });
    expect(isFulfilled(base, order([line({ qty: 1 })]))).toBe(false);
    expect(isFulfilled(base, order([line({ qty: 2 })]))).toBe(true);
    expect(isFulfilled(rule({ minimumAmount: 101 }), order([line()]))).toBe(false);
  });

  test('the minimum amount reads tax included or excluded', () => {
    const taxed = line({ priceSubtotal: 100, priceSubtotalIncl: 115 });
    expect(
      isFulfilled(rule({ minimumAmount: 110, minimumAmountTaxMode: 'incl' }), order([taxed])),
    ).toBe(true);
    expect(
      isFulfilled(rule({ minimumAmount: 110, minimumAmountTaxMode: 'excl' }), order([taxed])),
    ).toBe(false);
  });

  test('a refund order negates the amount', () => {
    expect(isFulfilled(rule({ minimumAmount: 50 }), order([line()], { isRefund: true }))).toBe(
      false,
    );
    expect(isFulfilled(rule({ minimumAmount: 50 }), order([line()]))).toBe(true);
  });

  test('a with_code rule needs its code applied and a nominative program its customer', () => {
    const coded = rule({ mode: 'with_code', code: 'PROMO10' });
    expect(isFulfilled(coded, order([line()]))).toBe(false);
    expect(isFulfilled(coded, order([line()], { appliedCodes: ['PROMO10'] }))).toBe(true);
    const nominative = rule({ programIsNominative: true });
    expect(isFulfilled(nominative, order([line()]))).toBe(false);
    expect(isFulfilled(nominative, order([line()], { partnerId: 3n }))).toBe(true);
  });

  test('no qualifying line is never fulfilled', () => {
    expect(isFulfilled(rule(), order([line({ isRewardLine: true })]))).toBe(false);
  });
});

describe('_get_pos_order_points (loyalty_rule.py:122-154)', () => {
  test('money mode earns the amount per currency unit', () => {
    expect(
      getPosOrderPoints(rule({ rewardPointAmount: 1 }), order([line({ priceSubtotalIncl: 100 })])),
    ).toBe(100);
  });

  test('money mode rounds DOWN at 0.01', () => {
    expect(getPosOrderPoints(rule(), order([line({ priceSubtotalIncl: 99.999 })]))).toBe(99.99);
  });

  test('money mode negates a refund amount, so negative refund lines earn positive points', () => {
    expect(
      getPosOrderPoints(rule(), order([line({ priceSubtotalIncl: -100 })], { isRefund: true })),
    ).toBe(100);
  });

  test('money mode counts other programs rewards but not its own nor payment rewards', () => {
    const lines = [
      line({ priceSubtotalIncl: 100 }),
      line({
        priceSubtotalIncl: -10,
        isRewardLine: true,
        rewardProgramId: 11n,
        rewardProgramType: 'promotion',
      }),
      line({
        priceSubtotalIncl: -10,
        isRewardLine: true,
        rewardProgramId: 10n,
        rewardProgramType: 'loyalty',
      }),
      line({
        priceSubtotalIncl: -5,
        isRewardLine: true,
        rewardProgramId: 12n,
        rewardProgramType: 'gift_card',
      }),
      line({
        priceSubtotalIncl: -5,
        isRewardLine: true,
        rewardProgramId: 13n,
        rewardProgramType: 'ewallet',
      }),
    ];
    expect(getPosOrderPoints(rule(), order(lines))).toBe(90);
  });

  test('order mode earns the flat amount', () => {
    expect(
      getPosOrderPoints(rule({ rewardPointMode: 'order', rewardPointAmount: 7 }), order([line()])),
    ).toBe(7);
  });

  test('unit mode earns the amount per qualifying unit', () => {
    expect(
      getPosOrderPoints(
        rule({ rewardPointMode: 'unit', rewardPointAmount: 5, minimumQty: 2 }),
        order([line({ qty: 2 })]),
      ),
    ).toBe(10);
  });

  test('no amount, an unfulfilled order or a mismatched pricelist earn nothing', () => {
    expect(getPosOrderPoints(rule({ rewardPointAmount: 0 }), order([line()]))).toBe(0);
    expect(getPosOrderPoints(rule({ minimumQty: 2 }), order([line()]))).toBe(0);
    expect(
      getPosOrderPoints(rule({ programPricelistIds: [5n] }), order([line()], { pricelistId: 6n })),
    ).toBe(0);
    expect(
      getPosOrderPoints(rule({ programPricelistIds: [5n] }), order([line()], { pricelistId: 5n })),
    ).toBe(100);
  });

  test('an unknown reward point mode earns nothing', () => {
    expect(getPosOrderPoints(rule({ rewardPointMode: 'other' }), order([line()]))).toBe(0);
  });
});

describe('_compute_promo_barcode (loyalty_rule.py:66-68)', () => {
  test('a new card code from the uuid', () => {
    expect(computePromoBarcode('550e8400-e29b-41d4-a716-446655440000')).toBe('0440-e29b-41d4');
  });
});

describe('_read_pos_data_from_metadata (loyalty_rule.py:29-41)', () => {
  test('the rule cache is dropped when no product date is cached or a product is newer', () => {
    expect(shouldInvalidateRuleCache({ cachedDates: [], changedProductDates: [] })).toBe(true);
    expect(shouldInvalidateRuleCache({ cachedDates: [100, 50], changedProductDates: [101] })).toBe(
      true,
    );
    expect(
      shouldInvalidateRuleCache({ cachedDates: [100, 50], changedProductDates: [100, 99] }),
    ).toBe(false);
    expect(shouldInvalidateRuleCache({ cachedDates: [100], changedProductDates: [] })).toBe(false);
  });
});
