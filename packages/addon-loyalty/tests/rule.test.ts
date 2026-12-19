import { describe, expect, test } from 'bun:test';

import {
  checkRewardPointSplit,
  checkRuleCodeUniqueness,
  computeCode,
  computeMode,
  computeRuleAmount,
  copyRuleCode,
  getRewardPointModeSelection,
  getValidProductDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_rule.py.

describe('_get_reward_point_mode_selection (loyalty_rule.py:41-50)', () => {
  test('labels the money mode with the currency symbol', () => {
    expect(getRewardPointModeSelection('$')).toEqual([
      ['order', 'per order'],
      ['money', 'per $ spent'],
      ['unit', 'per unit paid'],
    ]);
  });
});

describe('code and mode compute pair (loyalty_rule.py:135-149)', () => {
  test('an automatic rule has no code', () => {
    expect(computeCode('auto', 'FREE')).toBeNull();
    expect(computeCode('with_code', 'FREE')).toBe('FREE');
  });
  test('a code makes the rule apply with it', () => {
    expect(computeMode('FREE')).toBe('with_code');
    expect(computeMode(null)).toBe('auto');
    expect(computeMode('')).toBe('auto');
  });
});

describe('copy_data (loyalty_rule.py:33-40)', () => {
  test('the copied code gets a suffix unless the copy defaults set one', () => {
    expect(copyRuleCode('FREE', false)).toBe('FREE (copy)');
    expect(copyRuleCode('FREE', true)).toBe('FREE');
    expect(copyRuleCode(null, false)).toBeNull();
  });
});

describe('_constrains_code (loyalty_rule.py:117-134)', () => {
  const base = { existingRuleCodes: [], existingCardCodes: [] };
  test('active codes must be unique in the batch', () => {
    expect(
      checkRuleCodeUniqueness({
        ...base,
        rules: [
          { id: 1n, code: 'A', active: true },
          { id: 2n, code: 'A', active: true },
        ],
      }),
    ).toBe('The promo code must be unique.');
  });
  test('active codes must not clash with another rule', () => {
    expect(
      checkRuleCodeUniqueness({
        ...base,
        existingRuleCodes: ['A'],
        rules: [{ id: 1n, code: 'A', active: true }],
      }),
    ).toBe('The promo code must be unique.');
  });
  test('active codes must not clash with a coupon', () => {
    expect(
      checkRuleCodeUniqueness({
        ...base,
        existingCardCodes: ['A'],
        rules: [{ id: 1n, code: 'A', active: true }],
      }),
    ).toBe('A coupon with the same code was found.');
  });
  test('inactive rules are ignored', () => {
    expect(
      checkRuleCodeUniqueness({
        ...base,
        existingRuleCodes: ['A'],
        rules: [{ id: 1n, code: 'A', active: false }],
      }),
    ).toBeNull();
  });
});

describe('_constraint_trigger_multi (loyalty_rule.py:104-116)', () => {
  test('split is refused for both-applies and eWallet programs', () => {
    expect(
      checkRewardPointSplit({ rewardPointSplit: true, appliesOn: 'both', programType: 'loyalty' }),
    ).toBe('Split per unit is not allowed for Loyalty and eWallet programs.');
    expect(
      checkRewardPointSplit({
        rewardPointSplit: true,
        appliesOn: 'future',
        programType: 'ewallet',
      }),
    ).toBe('Split per unit is not allowed for Loyalty and eWallet programs.');
    expect(
      checkRewardPointSplit({
        rewardPointSplit: true,
        appliesOn: 'future',
        programType: 'loyalty',
      }),
    ).toBeNull();
    expect(
      checkRewardPointSplit({ rewardPointSplit: false, appliesOn: 'both', programType: 'loyalty' }),
    ).toBeNull();
  });
});

describe('_get_valid_product_domain (loyalty_rule.py:155-168)', () => {
  const base = { productIds: [], productCategoryId: null, productTagId: null, customDomain: null };
  test('no condition is TRUE, each condition is a leaf', () => {
    expect(getValidProductDomain(base)).toEqual([]);
    expect(getValidProductDomain({ ...base, productIds: [1n, 2n] })).toEqual([
      ['id', 'in', [1n, 2n]],
    ]);
    expect(getValidProductDomain({ ...base, productCategoryId: 7n })).toEqual([
      ['categ_id', 'child_of', 7n],
    ]);
    expect(getValidProductDomain({ ...base, productTagId: 8n })).toEqual([
      ['all_product_tag_ids', 'in', 8n],
    ]);
  });
  test('conditions are ORed and the custom domain is ANDed', () => {
    expect(
      getValidProductDomain({
        ...base,
        productIds: [1n],
        productTagId: 8n,
        customDomain: [['sale_ok', '=', true]],
      }),
    ).toEqual(['|', ['id', 'in', [1n]], ['all_product_tag_ids', 'in', 8n], ['sale_ok', '=', true]]);
  });
});

describe('_compute_amount (loyalty_rule.py:173-177)', () => {
  test('converts the minimum purchase with pkg-currency', () => {
    const rates = [
      { currency: 1n, company: null, day: '2026-06-15', rate: 1 },
      { currency: 2n, company: null, day: '2026-06-15', rate: 2 },
    ];
    expect(
      computeRuleAmount({
        minimumAmount: 100,
        fromCurrency: 1n,
        toCurrency: 2n,
        rates,
        rootCompany: 10n,
        day: '2026-06-15',
        toRounding: 0.01,
      }),
    ).toBe(200);
    expect(
      computeRuleAmount({
        minimumAmount: 100,
        fromCurrency: 2n,
        toCurrency: 1n,
        rates,
        rootCompany: 10n,
        day: '2026-06-15',
        toRounding: 0.01,
      }),
    ).toBe(50);
    expect(
      computeRuleAmount({
        minimumAmount: 100,
        fromCurrency: 1n,
        toCurrency: 1n,
        rates,
        rootCompany: 10n,
        day: '2026-06-15',
        toRounding: 0.01,
      }),
    ).toBe(100);
  });
});
