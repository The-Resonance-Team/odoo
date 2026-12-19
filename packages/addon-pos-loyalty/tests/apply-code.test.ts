import { describe, expect, test } from 'bun:test';

import { getAutoClaimReward, planApplyCode } from '../index';
import type { LoyaltyProgramRef, RewardRef, RuleCodeRef } from '../index';

// Odoo 20 source: pos_loyalty/static/src/app/models/pos_order.js:192-264.

function program(overrides: Partial<LoyaltyProgramRef> = {}): LoyaltyProgramRef {
  return {
    id: 10n,
    trigger: 'auto',
    appliesOn: 'current',
    isNominative: false,
    isPaymentProgram: false,
    pricelistIds: [],
    rewardIds: [1n],
    limitUsage: false,
    totalOrderCount: 0,
    maxUsage: 0,
    ...overrides,
  };
}

function reward(overrides: Partial<RewardRef> = {}): RewardRef {
  return { id: 1n, rewardType: 'discount', multiProduct: false, requiredPoints: 5, ...overrides };
}

function rule(overrides: Partial<RuleCodeRef> = {}): RuleCodeRef {
  return { code: 'PROMO', promoBarcode: 'PROMO-BAR', mode: 'auto', programId: 10n, ...overrides };
}

describe('applyCode (pos_order.js:192-244)', () => {
  const programs = new Map([[10n, program()]]);
  const rewards = new Map([[1n, reward()]]);
  const base = {
    code: 'CARD',
    cards: [],
    rules: [],
    programs,
    rewards,
    appliedCodes: [],
    partnerId: null,
    pricelistId: null,
  };

  test('an unknown code is rejected', () => {
    expect(planApplyCode({ ...base, code: 'NOPE' })).toEqual({
      success: false,
      programId: null,
      rejectionMessage: 'That card code is invalid (NOPE).',
    });
  });

  test('an already applied code is rejected', () => {
    const card = { id: 1n, code: 'CARD', partnerId: null, programId: 10n };
    expect(planApplyCode({ ...base, cards: [card], appliedCodes: ['CARD'] }).rejectionMessage).toBe(
      'That card code has already been scanned and activated.',
    );
    expect(
      planApplyCode({
        ...base,
        code: 'PROMO',
        rules: [rule({ mode: 'with_code' })],
        appliedCodes: ['PROMO'],
      }).rejectionMessage,
    ).toBe('That card code has already been scanned and activated.');
  });

  test('a program with a foreign pricelist is rejected', () => {
    const card = { id: 1n, code: 'CARD', partnerId: null, programId: 10n };
    expect(
      planApplyCode({
        ...base,
        cards: [card],
        programs: new Map([[10n, program({ pricelistIds: [5n] })]]),
        pricelistId: 6n,
      }).rejectionMessage,
    ).toBe('That card program requires a specific pricelist.');
  });

  test('a card of another customer is rejected, or sets its customer', () => {
    const card = { id: 1n, code: 'CARD', partnerId: 3n, programId: 10n };
    expect(planApplyCode({ ...base, cards: [card], partnerId: 4n }).rejectionMessage).toBe(
      'That card code belongs to someone else.',
    );
    const plan = planApplyCode({ ...base, cards: [card] });
    expect(plan.success).toBe(true);
    expect(plan.setPartnerId).toBe(3n);
    expect(plan.appliedCode).toBe('CARD');
    expect(plan.programId).toBe(10n);
  });

  test('a payment program card activates its payment', () => {
    const card = { id: 2n, code: 'CARD', partnerId: null, programId: 10n };
    expect(
      planApplyCode({
        ...base,
        cards: [card],
        programs: new Map([[10n, program({ isPaymentProgram: true })]]),
      }).activePaymentProgram,
    ).toEqual({ rewardId: 1n, cardId: 2n });
  });

  test('a product reward card program is auto-claimed, a discount one is not', () => {
    const card = { id: 1n, code: 'CARD', partnerId: null, programId: 10n };
    expect(
      planApplyCode({
        ...base,
        cards: [card],
        rewards: new Map([[1n, reward({ rewardType: 'product' })]]),
      }).autoClaimRewardId,
    ).toBe(1n);
    expect(planApplyCode({ ...base, cards: [card] }).autoClaimRewardId).toBeUndefined();
  });

  test('a with-code rule appends its code', () => {
    const plan = planApplyCode({
      ...base,
      code: 'PROMO-BAR',
      rules: [rule({ mode: 'with_code' })],
    });
    expect(plan.success).toBe(true);
    expect(plan.appliedCode).toBe('PROMO');
    expect(plan.programId).toBe(10n);
  });
});

describe('_autoClaimSingleProductReward (pos_order.js:246-264)', () => {
  test('only a single non-multi product reward of a non-future program is claimed', () => {
    const rewards = new Map([[1n, reward({ rewardType: 'product' })]]);
    expect(getAutoClaimReward(program(), rewards)).toBe(1n);
    expect(getAutoClaimReward(program({ appliesOn: 'future' }), rewards)).toBeNull();
    expect(
      getAutoClaimReward(
        program(),
        new Map([[1n, reward({ rewardType: 'product', multiProduct: true })]]),
      ),
    ).toBeNull();
    expect(
      getAutoClaimReward(program(), new Map([[1n, reward({ rewardType: 'discount' })]])),
    ).toBeNull();
    expect(getAutoClaimReward(program({ rewardIds: [1n, 2n] }), rewards)).toBeNull();
  });
});
