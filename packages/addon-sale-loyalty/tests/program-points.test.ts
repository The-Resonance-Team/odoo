// Odoo 20 source: sale_loyalty/models/sale_order.py:1447-1631
// (_program_check_compute_points); sale_loyalty/tests/test_program_rules.py
// :23-97 (minimum amount incl/excl), :182-258 (quantity and amount), :517-547
// (non-unit UoM); sale_loyalty/tests/test_loyalty.py:470-521 (money points).
import { describe, expect, test } from 'bun:test';

import { computeProgramPoints } from '../index';

import type { ProgramInput, ProgramOrderLineInput, ProgramRuleInput } from '../index';

function rule(overrides: Partial<ProgramRuleInput> = {}): ProgramRuleInput {
  return {
    id: 1n,
    mode: 'auto',
    programType: 'promotion',
    productIds: [],
    productDomainIsTrue: true,
    amountInOrderCurrency: 0,
    minimumAmount: 0,
    minimumAmountTaxMode: 'excl',
    minimumQty: 0,
    rewardPointAmount: 1,
    rewardPointMode: 'order',
    rewardPointSplit: false,
    ...overrides,
  };
}

function program(overrides: Partial<ProgramInput> = {}): ProgramInput {
  return {
    id: 10n,
    appliesOn: 'current',
    programType: 'promotion',
    isNominative: false,
    trigger: 'auto',
    currencyName: 'USD',
    hasTriggerProducts: false,
    ruleIds: [rule()],
    ...overrides,
  };
}

function line(overrides: Partial<ProgramOrderLineInput> = {}): ProgramOrderLineInput {
  return {
    id: 100n,
    productId: 1n,
    productQty: 1,
    productUomQty: 1,
    priceSubtotal: 100,
    priceTax: 15,
    priceTotal: 115,
    isProductLine: true,
    isRewardLine: false,
    rewardType: null,
    rewardProgramId: null,
    rewardProgramType: null,
    rewardProgramTrigger: null,
    comboItemId: null,
    ...overrides,
  };
}

const base = {
  programs: [program()],
  orderLines: [line()],
  codeEnabledRuleIds: [] as bigint[],
  partnerIsPublic: false,
  allowNominativePrograms: true,
  noEffectLineIds: [] as bigint[],
};

describe('computeProgramPoints (_program_check_compute_points, sale_order.py:1447-1631)', () => {
  test('an auto rule on a matching product gives its order points', () => {
    expect(computeProgramPoints(base)).toEqual([{ programId: 10n, points: [1] }]);
  });

  test('the minimum amount is compared excl or incl tax', () => {
    // test_program_rules_minimum_purchased_amount (test_program_rules.py:23-97).
    const notReached = computeProgramPoints({
      ...base,
      programs: [program({ ruleIds: [rule({ amountInOrderCurrency: 101, minimumAmount: 101 })] })],
    });
    expect(notReached[0].error).toContain('at least 101 USD');
    const inclReached = computeProgramPoints({
      ...base,
      programs: [
        program({
          ruleIds: [rule({ amountInOrderCurrency: 101, minimumAmountTaxMode: 'incl' })],
        }),
      ],
    });
    expect(inclReached[0].points).toEqual([1]);
  });

  test('the minimum quantity uses the product UoM quantity', () => {
    const result = computeProgramPoints({
      ...base,
      orderLines: [line({ productQty: 12, productUomQty: 1 })],
      programs: [program({ ruleIds: [rule({ productIds: [1n], minimumQty: 13 })] })],
    });
    expect(result[0].error).toBe(
      "You don't have the required product quantities on your sales order.",
    );
    const reached = computeProgramPoints({
      ...base,
      orderLines: [line({ productQty: 12, productUomQty: 1 })],
      programs: [program({ ruleIds: [rule({ productIds: [1n], minimumQty: 12 })] })],
    });
    expect(reached[0].points).toEqual([1]);
  });

  test('a code rule needs an enabled rule', () => {
    const coded = program({ ruleIds: [rule({ mode: 'with_code' })] });
    expect(computeProgramPoints({ ...base, programs: [coded] })[0].error).toBe(
      'This program requires a code to be applied.',
    );
    expect(
      computeProgramPoints({ ...base, programs: [coded], codeEnabledRuleIds: [1n] })[0].points,
    ).toEqual([1]);
  });

  test('money points count the paid amount of the rule products, discounts included', () => {
    // test_points_awarded_global_discount_code_no_domain_program
    // (test_loyalty.py:470-521): 100 product with a 10% discount gives 90 points.
    const result = computeProgramPoints({
      ...base,
      programs: [
        program({
          programType: 'loyalty',
          ruleIds: [rule({ productIds: [1n], rewardPointAmount: 1, rewardPointMode: 'money' })],
        }),
      ],
      orderLines: [
        line({ priceSubtotal: 100, priceTax: 0, priceTotal: 100 }),
        line({
          id: 101n,
          isRewardLine: true,
          rewardType: 'discount',
          rewardProgramId: 20n,
          rewardProgramType: 'promotion',
          rewardProgramTrigger: 'auto',
          priceSubtotal: -10,
          priceTax: 0,
          priceTotal: -10,
        }),
      ],
    });
    expect(result[0].points).toEqual([90]);
  });

  test('unit points multiply by the ordered quantity', () => {
    const result = computeProgramPoints({
      ...base,
      orderLines: [line({ id: 100n, productQty: 2 }), line({ id: 101n, productQty: 1 })],
      programs: [program({ ruleIds: [rule({ rewardPointMode: 'unit' })] })],
    });
    expect(result[0].points).toEqual([3]);
  });

  test('future-order split points are listed per unit', () => {
    const result = computeProgramPoints({
      ...base,
      orderLines: [line({ productQty: 3 })],
      programs: [
        program({
          appliesOn: 'future',
          ruleIds: [
            rule({ rewardPointMode: 'unit', rewardPointAmount: 0.5, rewardPointSplit: true }),
          ],
        }),
      ],
    });
    expect(result[0].points).toEqual([0, 0.5, 0.5, 0.5]);
  });

  test('future-order split money points are rounded down per unit', () => {
    const result = computeProgramPoints({
      ...base,
      orderLines: [line({ productUomQty: 2, priceSubtotal: 10, priceTax: 0, priceTotal: 10 })],
      programs: [
        program({
          appliesOn: 'future',
          ruleIds: [
            rule({ rewardPointMode: 'money', rewardPointAmount: 0.5, rewardPointSplit: true }),
          ],
        }),
      ],
    });
    // 0.5 * 10 / 2 = 2.5 per unit, two units.
    expect(result[0].points).toEqual([0, 2.5, 2.5]);
  });

  test('a public partner cannot use a nominative program', () => {
    const result = computeProgramPoints({
      ...base,
      programs: [program({ isNominative: true })],
      partnerIsPublic: true,
      allowNominativePrograms: false,
    });
    expect(result[0].error).toBe('This program is not available for public users.');
  });

  test('a productless line counts for a rule whose product domain is true', () => {
    const productless = line({ id: 100n, productId: null, productUomQty: 2 });
    const result = computeProgramPoints({
      ...base,
      orderLines: [productless],
      programs: [program({ ruleIds: [rule({ minimumQty: 2, rewardPointMode: 'unit' })] })],
    });
    expect(result[0].points).toEqual([2]);
  });

  test('a gift card rule does not count productless lines', () => {
    const productless = line({ id: 100n, productId: null, productUomQty: 2 });
    const result = computeProgramPoints({
      ...base,
      orderLines: [productless],
      programs: [
        program({
          programType: 'gift_card',
          ruleIds: [rule({ programType: 'gift_card' })],
        }),
      ],
    });
    expect(result[0].error).toBe(
      "You don't have the required product quantities on your sales order.",
    );
  });

  test('a zero reward point amount still matches and gives zero points', () => {
    const result = computeProgramPoints({
      ...base,
      programs: [program({ ruleIds: [rule({ rewardPointAmount: 0 })] })],
    });
    expect(result[0].points).toEqual([0]);
  });
});
