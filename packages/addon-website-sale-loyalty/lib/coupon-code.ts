/**
 * The website-aware promo code uniqueness constraint: a code may be shared by
 * programs that are not both reachable from the same website, but never by a
 * program and a coupon.
 */

export interface PromoCodeRuleFacts {
  id: number;
  code: string | null;
  mode: string;
  active: boolean;
  websiteId: number | null;
}

export type PromoCodeCheckResult =
  | { ok: true }
  | {
      ok: false;
      error: 'The promo code must be unique.' | 'A coupon with the same code was found.';
    };

/**
 * Check the codes of the rules being written against the other active rules
 * and the active coupons.
 *
 * `existingRules` mirrors Odoo's `search_read` and must already be scoped to
 * the websites of `rules` (plus the generic ones): a rule on another website
 * does not conflict. A rule with a website is checked both as that website's
 * code and as a generic code, so it conflicts with a generic rule and with
 * another rule of the same website. `couponCodes` are the codes of the active
 * loyalty cards.
 *
 * Odoo: `website_sale_loyalty/models/loyalty_rule.py:13-42`
 * (`LoyaltyRule._constrains_code`).
 */
export function checkPromoCodeUniqueness(input: {
  rules: readonly PromoCodeRuleFacts[];
  existingRules: readonly PromoCodeRuleFacts[];
  couponCodes: readonly (string | null)[];
}): PromoCodeCheckResult {
  const withCode = input.rules.filter((rule) => rule.mode === 'with_code' && rule.active);
  const mappedCodes = withCode.map((rule) => rule.code);
  const readResult = [
    ...input.existingRules.map((rule) => ({ code: rule.code, websiteId: rule.websiteId })),
    ...withCode.map((rule) => ({ code: rule.code, websiteId: rule.websiteId })),
  ];

  const existingCodes = new Set<string>();
  for (const result of readResult) {
    const websites = result.websiteId ? [result.websiteId, null] : [null];
    for (const website of websites) {
      const value = JSON.stringify([result.code, website]);
      if (existingCodes.has(value)) {
        return { ok: false, error: 'The promo code must be unique.' };
      }
      existingCodes.add(value);
    }
  }

  if (input.couponCodes.some((code) => mappedCodes.includes(code))) {
    return { ok: false, error: 'A coupon with the same code was found.' };
  }
  return { ok: true };
}
