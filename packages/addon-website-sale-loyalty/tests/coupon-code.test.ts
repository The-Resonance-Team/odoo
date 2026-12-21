import { describe, expect, test } from 'bun:test';

import { checkPromoCodeUniqueness, type PromoCodeRuleFacts } from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/loyalty_rule.py
// _constrains_code (13-42).

function rule(overrides: Partial<PromoCodeRuleFacts> & { id: number }): PromoCodeRuleFacts {
  return { code: 'ABC', mode: 'with_code', active: true, websiteId: null, ...overrides };
}

describe('checkPromoCodeUniqueness (loyalty_rule.py:13-42)', () => {
  test('no code means no conflict', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1, code: null, mode: 'auto' })],
        existingRules: [],
        couponCodes: [],
      }),
    ).toEqual({ ok: true });
  });

  test('two active rules of the batch sharing a code conflict', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1 }), rule({ id: 2 })],
        existingRules: [],
        couponCodes: [],
      }),
    ).toEqual({ ok: false, error: 'The promo code must be unique.' });
  });

  test('a website rule conflicts with a generic rule of the same code', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1, websiteId: 3 })],
        existingRules: [rule({ id: 9, websiteId: null })],
        couponCodes: [],
      }),
    ).toEqual({ ok: false, error: 'The promo code must be unique.' });
  });

  test('a website rule conflicts with another rule of the same website', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1, websiteId: 3 })],
        existingRules: [rule({ id: 9, websiteId: 3 })],
        couponCodes: [],
      }),
    ).toEqual({ ok: false, error: 'The promo code must be unique.' });
  });

  test('rules on different websites do not conflict: the search is scoped', () => {
    // The caller searched the existing rules among [False] + the websites of
    // the written rules, so a rule of website 4 is not part of the input.
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1, websiteId: 3 })],
        existingRules: [],
        couponCodes: [],
      }),
    ).toEqual({ ok: true });
  });

  test('inactive or automatic rules are ignored', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1, active: false }), rule({ id: 2, mode: 'auto' })],
        existingRules: [],
        couponCodes: [],
      }),
    ).toEqual({ ok: true });
  });

  test('a coupon sharing a program code is refused', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1 })],
        existingRules: [],
        couponCodes: ['XYZ', 'ABC'],
      }),
    ).toEqual({ ok: false, error: 'A coupon with the same code was found.' });
  });

  test('the uniqueness error wins over the coupon error', () => {
    expect(
      checkPromoCodeUniqueness({
        rules: [rule({ id: 1 }), rule({ id: 2 })],
        existingRules: [],
        couponCodes: ['ABC'],
      }),
    ).toEqual({ ok: false, error: 'The promo code must be unique.' });
  });
});
