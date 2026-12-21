// Pure ports of the pos_loyalty extensions of loyalty.rule in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/loyalty_rule.py (pinned
// 67611077d3ee):
//   _read_pos_data_from_metadata :29-41
//   _compute_valid_product_ids   :50-63 (grouping and domain only)
//   _compute_promo_barcode       :66-68
//   _in_domain                   :70-76
//   _counts_for_points           :78-84
//   _qualifying_lines            :86-95
//   _is_fulfilled                :97-120
//   _get_pos_order_points        :122-154
// plus their JS mirrors in static/src/app/models/loyalty_rule.js.
// Product searches and recordsets stay in the caller.

import { andDomains, generateCode, getValidProductDomain } from '@odoo/addon-loyalty';
import type { Domain } from '@odoo/addon-loyalty';
import { floatRound } from '@odoo/pkg-currency/float-round';

import type { Ref } from './common';
import { isPaymentProgramType, isProgramPricelistValid } from './common';
import type { LoyaltyPriceLine } from './order-line';
import { getLoyaltyPrice } from './order-line';

/** A pos.order.line as the rule decisions read it. */
export interface RuleLine extends LoyaltyPriceLine {
  readonly productId: Ref;
  readonly qty: number;
  readonly isRewardLine: boolean;
  readonly comboParentId?: Ref;
  readonly isTipLine: boolean;
  readonly rewardProgramId?: Ref;
  readonly rewardProgramType?: string | null;
}

/** The loyalty.rule values the pos_loyalty decisions read. */
export interface RuleInput {
  readonly id: bigint;
  readonly programId: bigint;
  readonly programIsNominative: boolean;
  readonly programPricelistIds: readonly bigint[];
  readonly mode: 'auto' | 'with_code';
  readonly code: string | null;
  readonly minimumQty: number;
  readonly minimumAmount: number;
  readonly minimumAmountTaxMode: 'incl' | 'excl';
  readonly anyProduct: boolean;
  readonly validProductIds: readonly bigint[];
  readonly rewardPointAmount: number;
  readonly rewardPointMode: 'order' | 'money' | 'unit' | string;
}

/** The pos.order values the rule decisions read. */
export interface RuleOrderInput {
  readonly appliedCodes: readonly string[];
  readonly partnerId: Ref;
  readonly isRefund: boolean;
  readonly pricelistId: Ref;
  readonly lines: readonly RuleLine[];
}

/**
 * _in_domain (loyalty_rule.py:70-76), mirroring _inDomain
 * (loyalty_rule.js:14-19): a rule with no product restriction matches every
 * product, otherwise the product must be one of the computed valid ones.
 */
export function inDomain(
  rule: { readonly anyProduct: boolean; readonly validProductIds: readonly bigint[] },
  productId: Ref,
): boolean {
  return rule.anyProduct || (productId !== null && rule.validProductIds.includes(productId));
}

/**
 * _counts_for_points (loyalty_rule.py:78-84), mirroring _countsForPoints
 * (loyalty_rule.js:38-43): combo children (priced through their parent) and
 * tips never earn points.
 */
export function countsForPoints(line: {
  readonly comboParentId?: Ref;
  readonly isTipLine: boolean;
}): boolean {
  return !line.comboParentId && !line.isTipLine;
}

/**
 * _qualifying_lines (loyalty_rule.py:86-95), mirroring _qualifyingLines
 * (loyalty_rule.js:50-63): the non-reward lines that count for points and
 * match the rule's product domain.
 */
export function qualifyingLines(
  lines: readonly RuleLine[],
  rule: Pick<RuleInput, 'anyProduct' | 'validProductIds'>,
): RuleLine[] {
  return lines.filter(
    (line) => !line.isRewardLine && countsForPoints(line) && inDomain(rule, line.productId),
  );
}

/**
 * _is_fulfilled (loyalty_rule.py:97-120), mirroring isFulfilled
 * (loyalty_rule.js:69-92): the code is activated when the rule applies with
 * one, a nominative program needs a customer, and the qualifying lines must
 * reach the minimum quantity and amount (the amount negated on a refund).
 */
export function isFulfilled(
  rule: RuleInput,
  order: RuleOrderInput,
  lines: readonly RuleLine[] = order.lines,
): boolean {
  if (rule.mode === 'with_code' && !order.appliedCodes.includes(rule.code ?? '')) {
    return false;
  }
  if (rule.programIsNominative && order.partnerId === null) {
    return false;
  }
  const qualifying = qualifyingLines(lines, rule);
  if (qualifying.length === 0) {
    return false;
  }
  const totalQty = qualifying.reduce((sum, line) => sum + line.qty, 0);
  if (totalQty < rule.minimumQty) {
    return false;
  }
  const amount = getLoyaltyPrice(qualifying, rule.minimumAmountTaxMode === 'incl');
  return (order.isRefund ? -amount : amount) >= rule.minimumAmount;
}

function isExcludedReward(line: RuleLine, programId: bigint): boolean {
  return (
    line.isRewardLine &&
    (line.rewardProgramId === programId || isPaymentProgramType(line.rewardProgramType ?? ''))
  );
}

/**
 * _get_pos_order_points (loyalty_rule.py:122-154), mirroring getPoints
 * (loyalty_rule.js:101-140): no points without an amount, a fulfilled order or
 * a matching pricelist; then the flat amount per order, the amount per unit of
 * money (rounded DOWN at 0.01, negated on a refund, excluding this program's
 * own rewards and payment-program lines) or per unit paid.
 */
export function getPosOrderPoints(
  rule: RuleInput,
  order: RuleOrderInput,
  lines: readonly RuleLine[] = order.lines,
): number {
  if (
    !rule.rewardPointAmount ||
    !isFulfilled(rule, order, lines) ||
    !isProgramPricelistValid({ pricelistIds: rule.programPricelistIds }, order.pricelistId)
  ) {
    return 0;
  }
  if (rule.rewardPointMode === 'order') {
    return rule.rewardPointAmount;
  }
  if (rule.rewardPointMode === 'money') {
    const moneyLines = lines.filter(
      (line) =>
        countsForPoints(line) &&
        inDomain(rule, line.productId) &&
        !isExcludedReward(line, rule.programId),
    );
    let moneyAmount = getLoyaltyPrice(moneyLines);
    if (order.isRefund) {
      moneyAmount = -moneyAmount;
    }
    return floatRound(rule.rewardPointAmount * moneyAmount, {
      precisionRounding: 0.01,
      roundingMethod: 'DOWN',
    });
  }
  if (rule.rewardPointMode === 'unit') {
    return (
      rule.rewardPointAmount * qualifyingLines(lines, rule).reduce((sum, line) => sum + line.qty, 0)
    );
  }
  return 0;
}

/** The parts of the _compute_valid_product_ids grouping key (loyalty_rule.py:50-63). */
export interface ValidProductGroupParts {
  readonly productIds: readonly bigint[];
  readonly productCategoryId: Ref;
  readonly productTagId: Ref;
  /** The normalized product_domain string of the grouping key. */
  readonly productDomain: string;
}

/**
 * _compute_valid_product_ids grouping (loyalty_rule.py:50-63): rules are
 * grouped by their product set, category, tag and custom domain, the two
 * default domains counting as no domain.
 */
export function getValidProductGroupParts(rule: {
  readonly productIds: readonly bigint[];
  readonly productCategoryId: Ref;
  readonly productTagId: Ref;
  readonly productDomain: string;
}): ValidProductGroupParts {
  const domain =
    rule.productDomain === '[]' || rule.productDomain === "[['sale_ok', '=', True]]"
      ? ''
      : rule.productDomain;
  return {
    productIds: rule.productIds,
    productCategoryId: rule.productCategoryId,
    productTagId: rule.productTagId,
    productDomain: domain,
  };
}

/** A stable Map key for one group of getValidProductGroupParts. */
export function getValidProductGroupKey(parts: ValidProductGroupParts): string {
  return JSON.stringify([
    parts.productIds.map(String),
    parts.productCategoryId === null ? null : String(parts.productCategoryId),
    parts.productTagId === null ? null : String(parts.productTagId),
    parts.productDomain,
  ]);
}

/**
 * _compute_valid_product_ids branch (loyalty_rule.py:56-63): a group with any
 * constraint searches its products and sets any_product False; a fully empty
 * group matches every product.
 */
export function isAnyProductGroup(parts: ValidProductGroupParts): boolean {
  return !(
    parts.productIds.length > 0 ||
    parts.productCategoryId !== null ||
    parts.productTagId !== null ||
    parts.productDomain !== ''
  );
}

/**
 * _compute_valid_product_ids search domain (loyalty_rule.py:58-59): POS
 * products matching the rule's valid-product domain. The custom domain is the
 * caller's literal_eval of product_domain.
 */
export function getValidProductSearchDomain(input: {
  readonly productIds: readonly bigint[];
  readonly productCategoryId: Ref;
  readonly productTagId: Ref;
  readonly customDomain: Domain | null;
}): Domain {
  const ruleDomain = getValidProductDomain({
    productIds: input.productIds,
    productCategoryId: input.productCategoryId,
    productTagId: input.productTagId,
    customDomain: input.customDomain,
  });
  return andDomains([[['available_in_pos', '=', true]], ruleDomain]);
}

/**
 * _compute_promo_barcode (loyalty_rule.py:66-68): a new card code generated
 * from a uuid, used as an alternative to the promo code.
 */
export function computePromoBarcode(uuid: string): string {
  return generateCode(uuid);
}

/**
 * _read_pos_data_from_metadata (loyalty_rule.py:29-41): valid_product_ids is
 * a non-stored compute, so a product entering or leaving a rule does not
 * change the rule's write_date. The rule cache is dropped when no product date
 * is cached yet or any product (or template) is newer than the newest cached
 * date.
 */
export function shouldInvalidateRuleCache(input: {
  readonly cachedDates: readonly number[];
  readonly changedProductDates: readonly number[];
}): boolean {
  if (input.cachedDates.length === 0) {
    return true;
  }
  const lastCached = Math.max(...input.cachedDates);
  return input.changedProductDates.some((date) => date > lastCached);
}
