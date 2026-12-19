import { describe, expect, test } from 'bun:test';

import { getDiscountApplicableLines, getDiscountProductIds } from '../index';
import type { DiscountCandidateLine, DiscountRewardRef } from '../index';

// Odoo 20 source:
// pos_loyalty/static/src/app/models/loyalty_reward.js:158-229.

function line(overrides: Partial<DiscountCandidateLine> = {}): DiscountCandidateLine {
  return {
    id: 1n,
    productId: 1n,
    qty: 1,
    priceSubtotal: 10,
    priceSubtotalIncl: 10,
    isRewardLine: false,
    isTipLine: false,
    isServiceFeeLine: false,
    ...overrides,
  };
}

function reward(overrides: Partial<DiscountRewardRef> = {}): DiscountRewardRef {
  return {
    rewardType: 'discount',
    discountApplicability: 'order',
    allDiscountProductIds: [],
    rewardProductDomain: 'null',
    ...overrides,
  };
}

const noDomain = () => false;

describe('getDiscountProductIds (loyalty_reward.js:208-229)', () => {
  const products = [{ id: 1n }, { id: 2n }, { id: 3n }];
  test('the server-shipped list wins', () => {
    expect(
      getDiscountProductIds({
        allDiscountProductIds: [2n],
        rewardProductDomain: 'null',
        products,
        contains: noDomain,
      }),
    ).toEqual(new Set([2n]));
  });
  test('an absent, null or empty domain is unrestricted', () => {
    for (const domain of ['', 'null', '[]']) {
      expect(
        getDiscountProductIds({
          allDiscountProductIds: [],
          rewardProductDomain: domain,
          products,
          contains: noDomain,
        }),
      ).toBeNull();
    }
  });
  test('the domain filters the loaded products', () => {
    expect(
      getDiscountProductIds({
        allDiscountProductIds: [],
        rewardProductDomain: JSON.stringify([['id', '!=', 2]]),
        products,
        contains: (_domain, product) => product.id !== 2n,
      }),
    ).toEqual(new Set([1n, 3n]));
  });
});

describe('getDiscountApplicableLines (loyalty_reward.js:158-206)', () => {
  test('order applicability keeps the positive, non-reward, non-tip, non-fee lines', () => {
    const lines = [
      line({ id: 1n }),
      line({ id: 2n, isRewardLine: true }),
      line({ id: 3n, comboParentId: 9n }),
      line({ id: 4n, isTipLine: true }),
      line({ id: 5n, qty: 0 }),
      line({ id: 6n, priceSubtotalIncl: 0 }),
      line({ id: 7n, isServiceFeeLine: true }),
    ];
    expect(
      getDiscountApplicableLines({
        reward: reward(),
        orderLines: lines,
        products: [],
        contains: noDomain,
      }).map((l) => l.id),
    ).toEqual([1n]);
  });

  test('a non-discount reward selects nothing', () => {
    expect(
      getDiscountApplicableLines({
        reward: reward({ rewardType: 'product' }),
        orderLines: [line()],
        products: [],
        contains: noDomain,
      }),
    ).toEqual([]);
  });

  test('specific applicability filters on the reward products', () => {
    const lines = [
      line({ id: 1n, productId: 1n }),
      line({ id: 2n, productId: 2n }),
      line({ id: 3n, productId: null }),
    ];
    expect(
      getDiscountApplicableLines({
        reward: reward({ discountApplicability: 'specific', allDiscountProductIds: [2n] }),
        orderLines: lines,
        products: [],
        contains: noDomain,
      }).map((l) => l.id),
    ).toEqual([2n]);
  });

  test('cheapest applicability picks the lowest unit price of the eligible products', () => {
    const lines = [
      line({ id: 1n, productId: 1n, qty: 2, priceSubtotalIncl: 20 }),
      line({ id: 2n, productId: 2n, qty: 1, priceSubtotalIncl: 6 }),
    ];
    expect(
      getDiscountApplicableLines({
        reward: reward({ discountApplicability: 'cheapest' }),
        orderLines: lines,
        products: [],
        contains: noDomain,
      }).map((l) => l.id),
    ).toEqual([2n]);
    expect(
      getDiscountApplicableLines({
        reward: reward({ discountApplicability: 'cheapest', allDiscountProductIds: [1n] }),
        orderLines: lines,
        products: [{ id: 1n }],
        contains: noDomain,
      }).map((l) => l.id),
    ).toEqual([1n]);
  });

  test('cheapest with no eligible line selects nothing', () => {
    expect(
      getDiscountApplicableLines({
        reward: reward({ discountApplicability: 'cheapest', allDiscountProductIds: [9n] }),
        orderLines: [line()],
        products: [{ id: 9n }],
        contains: noDomain,
      }),
    ).toEqual([]);
  });
});
