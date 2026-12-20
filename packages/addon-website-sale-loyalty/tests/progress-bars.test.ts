import { describe, expect, test } from 'bun:test';

import {
  getPromotionProgressBars,
  type ProgressBarOrderLine,
  type ProgressBarProgram,
  type PromotionProgressInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py
// _get_promotion_progress_bars (317-451).

function line(overrides: Partial<ProgressBarOrderLine> & { id: number }): ProgressBarOrderLine {
  return {
    productId: 10,
    productUomQty: 1,
    priceSubtotal: 0,
    priceTax: 0,
    rewardType: null,
    rewardProgramId: null,
    comboItemId: null,
    ...overrides,
  };
}

function program(overrides: Partial<ProgressBarProgram> & { id: number }): ProgressBarProgram {
  return {
    name: 'Promotion',
    limitUsage: false,
    totalOrderCount: 0,
    maxUsage: 0,
    rewardDescriptions: ['Reward'],
    rules: [],
    ...overrides,
  };
}

function input(overrides: Partial<PromotionProgressInput> = {}): PromotionProgressInput {
  return {
    hasWebsite: true,
    programs: [],
    appliedProgramIds: [],
    orderLines: [],
    notRewardedLines: [],
    noEffectLineIds: [],
    claimedRewardDescription: () => null,
    validProductIds: (_programIds, productIds) =>
      new Map([[1, productIds.filter((productId) => productId === 10)]]),
    baseQuantity: (orderLine) => orderLine.productUomQty,
    linesWithPrice: (orderLine) => [orderLine],
    programTrigger: () => null,
    ...overrides,
  };
}

const rule = {
  id: 1,
  minimumAmount: 100,
  minimumQty: 1,
  minimumAmountTaxMode: 'excl' as const,
};

describe('getPromotionProgressBars (sale_order.py:317-451)', () => {
  test('nothing is shown without a website or without programs', () => {
    expect(getPromotionProgressBars(input({ hasWebsite: false }))).toEqual([]);
    expect(getPromotionProgressBars(input())).toEqual([]);
  });

  test('usage-limited programs are dropped', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [
            program({ id: 1, limitUsage: true, totalOrderCount: 5, maxUsage: 5, rules: [rule] }),
          ],
          notRewardedLines: [line({ id: 1, productUomQty: 2, priceSubtotal: 60 })],
        }),
      ),
    ).toEqual([]);
  });

  test('an applied program shows a completed bar on its first rule with an amount', () => {
    const result = getPromotionProgressBars(
      input({
        programs: [
          program({
            id: 1,
            rewardDescriptions: ['10% off'],
            rules: [
              { ...rule, id: 1, minimumAmount: 0 },
              { ...rule, id: 2, minimumAmount: 20 },
              { ...rule, id: 3, minimumAmount: 10 },
            ],
          }),
        ],
        appliedProgramIds: [1],
        claimedRewardDescription: (programId) => (programId === 1 ? '10% off (claimed)' : null),
      }),
    );
    expect(result).toEqual([
      { programId: 1, rewardName: '10% off (claimed)', minimumAmount: 10, progress: 100 },
    ]);
  });

  test('an applied program without claimed reward falls back to its name', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [
            program({ id: 1, name: 'My promotion', rules: [{ ...rule, minimumAmount: 5 }] }),
          ],
          appliedProgramIds: [1],
        }),
      ),
    ).toEqual([{ programId: 1, rewardName: 'My promotion', minimumAmount: 5, progress: 100 }]);
  });

  test('an unapplied program under its minimum amount shows its progress', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rewardDescriptions: ['10% off'], rules: [rule] })],
          orderLines: [line({ id: 1, productUomQty: 2, priceSubtotal: 60 })],
          notRewardedLines: [line({ id: 1, productUomQty: 2, priceSubtotal: 60 })],
        }),
      ),
    ).toEqual([{ programId: 1, rewardName: '10% off', minimumAmount: 100, progress: 60 }]);
  });

  test('a reached amount shows no bar', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [rule] })],
          orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 120 })],
          notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 120 })],
        }),
      ),
    ).toEqual([]);
  });

  test('the minimum quantity must be reached', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [{ ...rule, minimumQty: 3 }] })],
          orderLines: [line({ id: 1, productUomQty: 2, priceSubtotal: 60 })],
          notRewardedLines: [line({ id: 1, productUomQty: 2, priceSubtotal: 60 })],
        }),
      ),
    ).toEqual([]);
  });

  test('a rule without matching products shows no bar', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [rule] })],
          orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 60 })],
          notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 60 })],
          validProductIds: () => new Map(),
        }),
      ),
    ).toEqual([]);
  });

  test('tax-included rules add the tax to the current amount', () => {
    const inclRule = { ...rule, minimumAmountTaxMode: 'incl' as const };
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [inclRule] })],
          orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 80, priceTax: 10 })],
          notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 80, priceTax: 10 })],
        }),
      )[0].progress,
    ).toBe(90);
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [inclRule] })],
          orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 90, priceTax: 10 })],
          notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 90, priceTax: 10 })],
        }),
      ),
    ).toEqual([]);
  });

  test('tax-excluded rules ignore the tax', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [rule] })],
          orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 90, priceTax: 20 })],
          notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 90, priceTax: 20 })],
        }),
      )[0].progress,
    ).toBe(90);
  });

  test('automatic discount lines do not count toward the amount', () => {
    expect(
      getPromotionProgressBars(
        input({
          programs: [program({ id: 1, rules: [rule] })],
          orderLines: [
            line({
              id: 2,
              rewardType: 'discount',
              rewardProgramId: 5,
              priceSubtotal: 40,
            }),
          ],
          notRewardedLines: [line({ id: 1, productUomQty: 1 })],
          programTrigger: (programId) => (programId === 5 ? 'auto' : null),
        }),
      ),
    ).toEqual([{ programId: 1, rewardName: 'Reward', minimumAmount: 100, progress: 0 }]);
  });

  test('applied bars come before unapplied ones', () => {
    const result = getPromotionProgressBars(
      input({
        programs: [
          program({ id: 1, rules: [rule] }),
          program({ id: 2, rules: [{ ...rule, id: 9, minimumAmount: 30 }] }),
        ],
        appliedProgramIds: [2],
        orderLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 50 })],
        notRewardedLines: [line({ id: 1, productUomQty: 1, priceSubtotal: 50 })],
        validProductIds: () =>
          new Map([
            [1, [10]],
            [9, [10]],
          ]),
      }),
    );
    expect(result.map((bar) => [bar.programId, bar.progress])).toEqual([
      [2, 100],
      [1, 50],
    ]);
  });
});
