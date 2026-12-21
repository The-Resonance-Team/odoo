import { describe, expect, test } from 'bun:test';

import {
  getAppliedProgramIds,
  getAvailableRewards,
  isProgramCodeActivated,
  isProgramUsageExceeded,
  matchCode,
} from '../index';
import type { LoyaltyProgramRef, RewardRef, RuleCodeRef } from '../index';

// Odoo 20 source: pos_loyalty/static/src/app/models/pos_order.js and
// loyalty_rule.js.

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

describe('matchCode (loyalty_rule.js:27-36)', () => {
  test('a with-code rule matches its code or its promo barcode', () => {
    expect(matchCode(rule({ mode: 'with_code' }), 'PROMO')).toBe(true);
    expect(matchCode(rule({ mode: 'with_code' }), 'PROMO-BAR')).toBe(true);
    expect(matchCode(rule({ mode: 'with_code' }), 'OTHER')).toBe(false);
    expect(matchCode(rule({ mode: 'auto' }), 'PROMO')).toBe(false);
  });
});

describe('activation and usage (pos_order.js:33-54)', () => {
  test('a rule code or a card code of the program activates it', () => {
    expect(
      isProgramCodeActivated({
        programId: 10n,
        rules: [rule()],
        cards: [],
        appliedCodes: ['PROMO'],
      }),
    ).toBe(true);
    expect(
      isProgramCodeActivated({
        programId: 10n,
        rules: [],
        cards: [{ programId: 10n, code: 'CARD' }],
        appliedCodes: ['CARD'],
      }),
    ).toBe(true);
    expect(
      isProgramCodeActivated({
        programId: 10n,
        rules: [],
        cards: [{ programId: 11n, code: 'CARD' }],
        appliedCodes: ['CARD'],
      }),
    ).toBe(false);
    expect(
      isProgramCodeActivated({ programId: 10n, rules: [rule()], cards: [], appliedCodes: [] }),
    ).toBe(false);
  });

  test('the usage limit is exceeded at the maximum', () => {
    expect(isProgramUsageExceeded({ limitUsage: true, totalOrderCount: 5, maxUsage: 5 })).toBe(
      true,
    );
    expect(isProgramUsageExceeded({ limitUsage: true, totalOrderCount: 4, maxUsage: 5 })).toBe(
      false,
    );
    expect(isProgramUsageExceeded({ limitUsage: false, totalOrderCount: 9, maxUsage: 5 })).toBe(
      false,
    );
  });
});

describe('appliedPrograms (pos_order.js:69-95)', () => {
  const base = {
    programs: [program()],
    rewards: new Map([[1n, reward()]]),
    rules: [rule()],
    cards: [],
    appliedCodes: [],
    disabledProgramIds: [],
    pricelistId: null,
  };

  test('a single discount reward program is applied', () => {
    expect(getAppliedProgramIds(base)).toEqual([10n]);
  });

  test('nominative, payment, disabled, exceeded, pricelist or reward shapes exclude a program', () => {
    expect(getAppliedProgramIds({ ...base, programs: [program({ isNominative: true })] })).toEqual(
      [],
    );
    expect(
      getAppliedProgramIds({ ...base, programs: [program({ isPaymentProgram: true })] }),
    ).toEqual([]);
    expect(getAppliedProgramIds({ ...base, disabledProgramIds: [10n] })).toEqual([]);
    expect(
      getAppliedProgramIds({
        ...base,
        programs: [program({ limitUsage: true, totalOrderCount: 5, maxUsage: 5 })],
      }),
    ).toEqual([]);
    expect(
      getAppliedProgramIds({
        ...base,
        programs: [program({ pricelistIds: [5n] })],
        pricelistId: 6n,
      }),
    ).toEqual([]);
    expect(getAppliedProgramIds({ ...base, programs: [program({ rewardIds: [1n, 2n] })] })).toEqual(
      [],
    );
    expect(
      getAppliedProgramIds({
        ...base,
        rewards: new Map([[1n, reward({ rewardType: 'product' })]]),
      }),
    ).toEqual([]);
  });

  test('a with_code program needs its code, and a future program too', () => {
    const coded = program({ trigger: 'with_code' });
    expect(getAppliedProgramIds({ ...base, programs: [coded] })).toEqual([]);
    expect(getAppliedProgramIds({ ...base, programs: [coded], appliedCodes: ['PROMO'] })).toEqual([
      10n,
    ]);
    const future = program({ appliesOn: 'future' });
    expect(getAppliedProgramIds({ ...base, programs: [future] })).toEqual([]);
    // A future program is only excluded when no code is activated.
    expect(getAppliedProgramIds({ ...base, programs: [future], appliedCodes: ['PROMO'] })).toEqual([
      10n,
    ]);
  });
});

describe('availableRewards (pos_order.js:97-132)', () => {
  const rewards = new Map([
    [1n, reward({ requiredPoints: 5 })],
    [2n, reward({ id: 2n, requiredPoints: 20 })],
  ]);
  const base = {
    programs: [{ ...program({ rewardIds: [1n, 2n] }), points: 10 }],
    rewards,
    rules: [rule()],
    cards: [],
    appliedCodes: [],
    appliedRewardIds: new Set<bigint>(),
    partnerId: null,
    pricelistId: null,
  };

  test('rewards under the points and not yet claimed are available', () => {
    expect(getAvailableRewards(base)).toEqual([{ programId: 10n, rewardId: 1n, points: 10 }]);
    expect(getAvailableRewards({ ...base, appliedRewardIds: new Set([1n]) })).toEqual([]);
  });

  test('program filters still apply', () => {
    expect(
      getAvailableRewards({ ...base, programs: [{ ...base.programs[0], trigger: 'with_code' }] }),
    ).toEqual([]);
    expect(
      getAvailableRewards({ ...base, programs: [{ ...base.programs[0], isNominative: true }] }),
    ).toEqual([]);
    expect(
      getAvailableRewards({
        ...base,
        programs: [{ ...base.programs[0], limitUsage: true, totalOrderCount: 5, maxUsage: 5 }],
      }),
    ).toEqual([]);
    expect(
      getAvailableRewards({
        ...base,
        programs: [{ ...base.programs[0], pricelistIds: [5n] }],
        pricelistId: 6n,
      }),
    ).toEqual([]);
  });
});
