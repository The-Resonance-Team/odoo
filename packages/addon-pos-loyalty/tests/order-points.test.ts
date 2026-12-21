import { describe, expect, test } from 'bun:test';

import {
  getAvailablePoints,
  getEarnedPoints,
  getNewBalance,
  getPoints,
  getSpentPoints,
} from '../index';
import type {
  PointsCardRef,
  PointsInput,
  ProgramPointsRef,
  RewardPointsLine,
  RuleInput,
  RuleLine,
  RuleOrderInput,
} from '../index';

// Odoo 20 source: pos_loyalty/static/src/app/models/loyalty_program.js.
// today: 2026-12-20.

const TODAY = '2026-12-20';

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

function order(lines: RuleLine[], overrides: Partial<RuleOrderInput> = {}): RuleOrderInput {
  return {
    appliedCodes: [],
    partnerId: null,
    isRefund: false,
    pricelistId: null,
    lines,
    ...overrides,
  };
}

function program(overrides: Partial<ProgramPointsRef> = {}): ProgramPointsRef {
  return {
    id: 10n,
    programType: 'loyalty',
    isPaymentProgram: false,
    isNominative: false,
    appliesOn: 'both',
    pricelistIds: [],
    ruleIds: [rule()],
    ...overrides,
  };
}

function card(overrides: Partial<PointsCardRef> = {}): PointsCardRef {
  return {
    id: 1n,
    programId: 10n,
    code: 'ABC',
    points: 20,
    partnerId: null,
    expirationDate: null,
    ...overrides,
  };
}

function rewardLine(overrides: Partial<RewardPointsLine> = {}): RewardPointsLine {
  return {
    productId: 5n,
    qty: 1,
    priceSubtotal: -10,
    priceSubtotalIncl: -10,
    isRewardLine: true,
    isTipLine: false,
    rewardProgramId: 10n,
    pointsCost: 5,
    ...overrides,
  };
}

function points(overrides: Partial<PointsInput> = {}): PointsInput {
  return {
    program: program(),
    order: order([line()]),
    cards: [],
    rewardLines: [],
    refundReversal: { issued: 0, used: 0 },
    today: TODAY,
    ...overrides,
  };
}

describe('getEarnedPoints (loyalty_program.js:13-32)', () => {
  test('the rules are summed', () => {
    expect(getEarnedPoints(points())).toBe(100);
    expect(
      getEarnedPoints(points({ program: program({ ruleIds: [rule(), rule({ id: 2n })] }) })),
    ).toBe(200);
  });
  test('coupons earn nothing', () => {
    expect(getEarnedPoints(points({ program: program({ programType: 'coupons' }) }))).toBe(0);
  });
  test('a refund of a non-payment program uses the reversal', () => {
    expect(
      getEarnedPoints(
        points({
          order: order([line()], { isRefund: true }),
          refundReversal: { issued: -50, used: 0 },
        }),
      ),
    ).toBe(-50);
    expect(
      getEarnedPoints(
        points({
          program: program({ isPaymentProgram: true }),
          order: order([line({ priceSubtotalIncl: -100 })], { isRefund: true }),
          refundReversal: { issued: -50, used: 0 },
        }),
      ),
    ).toBe(100);
  });
});

describe('getAvailablePoints (loyalty_program.js:84-110)', () => {
  test('cards count when their code was applied', () => {
    expect(getAvailablePoints(points({ order: order([line()], { appliedCodes: ['ABC'] }) }))).toBe(
      0,
    );
    expect(
      getAvailablePoints(
        points({ cards: [card()], order: order([line()], { appliedCodes: ['ABC'] }) }),
      ),
    ).toBe(20);
  });
  test('expired cards and cards of other programs do not count', () => {
    const applied = order([line()], { appliedCodes: ['ABC'] });
    expect(
      getAvailablePoints(
        points({ cards: [card({ expirationDate: '2026-12-19' })], order: applied }),
      ),
    ).toBe(0);
    expect(getAvailablePoints(points({ cards: [card({ programId: 11n })], order: applied }))).toBe(
      0,
    );
  });
  test('a nominative program counts its customer card', () => {
    const nominative = program({ isNominative: true });
    expect(
      getAvailablePoints(
        points({
          program: nominative,
          cards: [card({ partnerId: 3n })],
          order: order([line()], { partnerId: 3n }),
        }),
      ),
    ).toBe(20);
    expect(
      getAvailablePoints(
        points({
          program: nominative,
          cards: [card({ partnerId: 3n })],
          order: order([line()], { partnerId: 4n }),
        }),
      ),
    ).toBe(0);
  });
  test('a coupon program with unfulfilled rules has nothing available', () => {
    const coupons = program({ programType: 'coupons', ruleIds: [rule({ minimumQty: 2 })] });
    const applied = order([line()], { appliedCodes: ['ABC'] });
    expect(getAvailablePoints(points({ program: coupons, cards: [card()], order: applied }))).toBe(
      0,
    );
    expect(
      getAvailablePoints(
        points({
          program: coupons,
          cards: [card()],
          order: order([line({ qty: 2 })], { appliedCodes: ['ABC'] }),
        }),
      ),
    ).toBe(20);
  });
});

describe('getSpentPoints (loyalty_program.js:112-129)', () => {
  test('the reward lines of the program sum their cost', () => {
    expect(
      getSpentPoints(
        points({
          rewardLines: [
            rewardLine(),
            rewardLine({ pointsCost: 2 }),
            rewardLine({ rewardProgramId: 11n, pointsCost: 9 }),
          ],
        }),
      ),
    ).toBe(7);
  });
  test('a refund of a non-payment program uses the reversal', () => {
    expect(
      getSpentPoints(
        points({
          order: order([line()], { isRefund: true }),
          refundReversal: { issued: 0, used: 75 },
        }),
      ),
    ).toBe(75);
  });
});

describe('getNewBalance and getPoints (loyalty_program.js:131-145)', () => {
  test('the new balance adds earned and available, minus spent', () => {
    expect(getNewBalance({ earned: 10, available: 5, spent: 3 })).toBe(12);
  });
  test('a future-order program only spends the card balance', () => {
    const future = program({ appliesOn: 'future' });
    const input = points({
      program: future,
      cards: [card()],
      order: order([line()], { appliedCodes: ['ABC'] }),
    });
    expect(getPoints(input)).toBe(20);
  });
  test('other programs use earned plus available minus spent', () => {
    const input = points({
      cards: [card()],
      order: order([line()], { appliedCodes: ['ABC'] }),
      rewardLines: [rewardLine()],
    });
    expect(getPoints(input)).toBe(100 + 20 - 5);
  });
});
