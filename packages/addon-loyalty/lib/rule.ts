// Pure ports of the loyalty.rule computes and checks of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_rule.py (pinned
// 67611077d3ee):
//   default_get                     :14-32 (see applyTypeDefaultsForModel)
//   copy_data                       :33-40
//   _get_reward_point_mode_selection :41-50
//   _constraint_trigger_multi        :104-116
//   _constrains_code                :117-134
//   _compute_code                   :135-141
//   _compute_mode                   :142-149
//   _get_valid_product_domain       :155-168
//   _get_valid_products             :169-172 (search stays in the caller)
//   _compute_amount                 :173-177
// Recordsets, searches and currency records stay in the caller.

import { convert } from '@odoo/pkg-currency';
import type { RateRow } from '@odoo/pkg-currency';

import type { Domain } from './domain';
import { andDomains, orDomains, TRUE_DOMAIN } from './domain';

export type RewardPointMode = 'order' | 'money' | 'unit';
export type RuleMode = 'auto' | 'with_code';

/** _get_reward_point_mode_selection (loyalty_rule.py:41-50), as tuples. */
export function getRewardPointModeSelection(
  currencySymbol: string,
): readonly (readonly [RewardPointMode, string])[] {
  return [
    ['order', 'per order'],
    ['money', `per ${currencySymbol} spent`],
    ['unit', 'per unit paid'],
  ];
}

/**
 * copy_data (loyalty_rule.py:33-40): a copied rule's code gets a " (copy)"
 * suffix unless the copy defaults already provide one.
 */
export function copyRuleCode(code: string | null, hasCodeInCopyDefaults: boolean): string | null {
  if (hasCodeInCopyDefaults || !code) {
    return code;
  }
  return `${code} (copy)`;
}

/** _compute_code (loyalty_rule.py:135-141): an automatic rule has no code. */
export function computeCode(mode: RuleMode, code: string | null): string | null {
  return mode === 'auto' ? null : code;
}

/** _compute_mode (loyalty_rule.py:142-149): a rule with a code applies with it. */
export function computeMode(code: string | null): RuleMode {
  return code ? 'with_code' : 'auto';
}

export interface RuleCodeCheckInput {
  /** The rules being written, in recordset order. */
  readonly rules: readonly {
    readonly id: bigint;
    readonly code: string | null;
    readonly active: boolean;
  }[];
  /** Codes of other active with_code rules (the search excludes the written ids). */
  readonly existingRuleCodes: readonly string[];
  /** Codes of active loyalty cards. */
  readonly existingCardCodes: readonly string[];
}

/**
 * _constrains_code (loyalty_rule.py:117-134): the active codes of the batch
 * must be unique among themselves and against other active rules, and must not
 * collide with a coupon code.
 */
export function checkRuleCodeUniqueness(input: RuleCodeCheckInput): string | null {
  const mappedCodes = input.rules
    .filter((rule) => rule.code && rule.active)
    .map((rule) => rule.code as string);
  const hasDuplicate = mappedCodes.length !== new Set(mappedCodes).size;
  const clashesWithRule = mappedCodes.some((code) => input.existingRuleCodes.includes(code));
  if (hasDuplicate || clashesWithRule) {
    return 'The promo code must be unique.';
  }
  if (mappedCodes.some((code) => input.existingCardCodes.includes(code))) {
    return 'A coupon with the same code was found.';
  }
  return null;
}

/** _constraint_trigger_multi (loyalty_rule.py:104-116). */
export function checkRewardPointSplit(input: {
  readonly rewardPointSplit: boolean;
  readonly appliesOn: 'current' | 'future' | 'both';
  readonly programType: string;
}): string | null {
  if (input.rewardPointSplit && (input.appliesOn === 'both' || input.programType === 'ewallet')) {
    return 'Split per unit is not allowed for Loyalty and eWallet programs.';
  }
  return null;
}

export interface ValidProductDomainInput {
  readonly productIds: readonly bigint[];
  readonly productCategoryId: bigint | null;
  readonly productTagId: bigint | null;
  /** `product_domain` after literal_eval; `[]` means no extra domain. */
  readonly customDomain: Domain | null;
}

/**
 * _get_valid_product_domain (loyalty_rule.py:155-168): OR of the product,
 * category (`child_of`) and tag conditions, ANDed with the custom domain when
 * not empty; the TRUE domain with no condition.
 */
export function getValidProductDomain(input: ValidProductDomainInput): Domain {
  const constrains: Domain[] = [];
  if (input.productIds.length > 0) {
    constrains.push([['id', 'in', input.productIds]]);
  }
  if (input.productCategoryId !== null) {
    constrains.push([['categ_id', 'child_of', input.productCategoryId]]);
  }
  if (input.productTagId !== null) {
    constrains.push([['all_product_tag_ids', 'in', input.productTagId]]);
  }
  let domain = constrains.length > 0 ? orDomains(constrains) : TRUE_DOMAIN;
  if (input.customDomain && input.customDomain.length > 0) {
    domain = andDomains([domain, input.customDomain]);
  }
  return domain;
}

export interface RuleAmountInput {
  readonly minimumAmount: number;
  readonly fromCurrency: bigint;
  readonly toCurrency: bigint;
  readonly rates: readonly RateRow[];
  readonly rootCompany: bigint;
  readonly day: string;
  readonly toRounding: number;
}

/**
 * _compute_amount (loyalty_rule.py:173-177): `currency_id._convert` of the
 * minimum purchase into the target currency with the company (or current
 * company) as conversion context. pkg-currency owns the rate selection and the
 * target rounding.
 */
export function computeRuleAmount(input: RuleAmountInput): number {
  return convert(
    input.minimumAmount,
    input.fromCurrency,
    input.toCurrency,
    input.rates,
    input.rootCompany,
    input.day,
    input.toRounding,
  );
}
