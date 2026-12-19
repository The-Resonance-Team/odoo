// Pure ports of the loyalty.reward computes and checks of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_reward.py (pinned
// 67611077d3ee):
//   _get_discount_mode_select          :36-45
//   _compute_display_name              :46-50
//   _compute_reward_product_uom_id     :150-154
//   _compute_multi_product             :233-243
//   _compute_description               :255-328
//   _compute_is_global_discount        :329-337
//   _compute_user_has_debug            :338-342
//   _check_reward_product_id_no_combo  :343-347
// Recordsets, currency records and product searches are replaced by plain
// values; translated texts are the English source terms.

import { formatG } from './python-format';

export type RewardType = 'product' | 'discount';
export type DiscountMode = 'percent' | 'per_order' | 'per_point';
export type DiscountApplicability = 'order' | 'cheapest' | 'specific';
export type ProgramTypeForReward =
  | 'coupons'
  | 'gift_card'
  | 'loyalty'
  | 'promotion'
  | 'ewallet'
  | 'promo_code'
  | 'buy_x_get_y'
  | 'next_order_coupons';

/** _get_discount_mode_select (loyalty_reward.py:36-45), as selection tuples. */
export function getDiscountModeSelect(
  currencySymbol: string,
): readonly (readonly [DiscountMode, string])[] {
  return [
    ['percent', '%'],
    ['per_order', currencySymbol],
    ['per_point', `${currencySymbol} per point`],
  ];
}

/** _compute_display_name (loyalty_reward.py:46-50). */
export function computeRewardDisplayName(programName: string, description: string): string {
  return `${programName} - ${description}`;
}

/** _compute_reward_product_uom_id (loyalty_reward.py:150-154): `[:1]`. */
export function computeRewardProductUomId(
  rewardProductUomIds: readonly (bigint | false | null)[],
): bigint | null {
  for (const id of rewardProductUomIds) {
    if (id) {
      return id;
    }
  }
  return null;
}

export interface MultiProductInput {
  readonly rewardType: RewardType;
  readonly rewardProductId: bigint | null;
  readonly tagProducts: readonly { readonly id: bigint; readonly type: string }[];
}

export interface MultiProductResult {
  readonly multiProduct: boolean;
  readonly rewardProductIds: readonly bigint[];
}

/**
 * _compute_multi_product (loyalty_reward.py:233-243): the products of the
 * reward are its product plus the tag's non-combo products, as one recordset
 * (duplicates dropped, order kept). Only a product reward exposes them, and it
 * is multi when more than one remains.
 */
export function computeMultiProduct(input: MultiProductInput): MultiProductResult {
  const products: bigint[] = [];
  if (input.rewardProductId !== null) {
    products.push(input.rewardProductId);
  }
  for (const product of input.tagProducts) {
    if (product.type !== 'combo' && !products.includes(product.id)) {
      products.push(product.id);
    }
  }
  const isProductReward = input.rewardType === 'product';
  return {
    multiProduct: isProductReward && products.length > 1,
    rewardProductIds: isProductReward ? products : [],
  };
}

export interface RewardDescriptionInput {
  readonly programType: ProgramTypeForReward;
  readonly rewardType: RewardType;
  /** `reward_product_ids` display names, without the default code. */
  readonly rewardProductDisplayNames: readonly string[];
  /** `reward_product_id` display name, used when exactly one product. */
  readonly rewardProductDisplayName: string;
  readonly currency: { readonly symbol: string; readonly position: 'before' | 'after' } | null;
  readonly discount: number;
  readonly discountMode: DiscountMode;
  readonly discountApplicability: DiscountApplicability;
  readonly discountMaxAmount: number;
  /** `len(search(_get_discount_product_domain(), limit=2))`. */
  readonly specificProductAvailableCount: number;
  /** The found product's display name when exactly one is available. */
  readonly specificProductDisplayName: string;
}

function formatAmount(
  amount: number,
  currency: { readonly symbol: string; readonly position: 'before' | 'after' },
): string {
  const symbol = currency.symbol;
  return currency.position === 'before'
    ? `${symbol} ${formatG(amount)}`
    : `${formatG(amount)} ${symbol}`;
}

/**
 * _compute_description (loyalty_reward.py:255-328): the reward label. Gift
 * card and eWallet programs win over the reward type; product rewards name
 * their products; discount rewards state the amount, its mode and its
 * applicability, then the optional maximum.
 */
export function computeDescription(input: RewardDescriptionInput): string {
  if (input.programType === 'gift_card') {
    return 'Gift Card';
  }
  if (input.programType === 'ewallet') {
    return 'eWallet';
  }
  if (input.rewardType === 'product') {
    const products = input.rewardProductDisplayNames;
    if (products.length === 0) {
      return 'Free Product';
    }
    if (products.length === 1) {
      return `Free Product - ${input.rewardProductDisplayName}`;
    }
    return `Free Product - [${products.join(', ')}]`;
  }
  if (input.rewardType !== 'discount') {
    return '';
  }
  const currency = input.currency ?? { symbol: '', position: 'after' as const };
  let text = '';
  if (input.discountMode === 'percent') {
    text = `${formatG(input.discount)}% on `;
  } else if (input.discountMode === 'per_point') {
    text = `${formatAmount(input.discount, currency)} per point on `;
  } else if (input.discountMode === 'per_order') {
    text = `${formatAmount(input.discount, currency)} on `;
  }
  if (input.discountApplicability === 'order') {
    text += 'your order';
  } else if (input.discountApplicability === 'cheapest') {
    text += 'the cheapest product';
  } else if (input.discountApplicability === 'specific') {
    text +=
      input.specificProductAvailableCount === 1
        ? input.specificProductDisplayName
        : 'specific products';
  }
  if (input.discountMaxAmount) {
    text += ` (Max ${formatAmount(input.discountMaxAmount, currency)})`;
  }
  return text;
}

/** _compute_is_global_discount (loyalty_reward.py:329-337). */
export function computeIsGlobalDiscount(input: {
  readonly rewardType: RewardType;
  readonly discountApplicability: DiscountApplicability;
  readonly discountMode: DiscountMode;
}): boolean {
  return (
    input.rewardType === 'discount' &&
    input.discountApplicability === 'order' &&
    (input.discountMode === 'per_order' || input.discountMode === 'percent')
  );
}

/** _compute_user_has_debug (loyalty_reward.py:338-342): depends on the user group. */
export function computeUserHasDebug(hasNoOneGroup: boolean): boolean {
  return hasNoOneGroup;
}

/** _check_reward_product_id_no_combo (loyalty_reward.py:343-347). */
export function checkRewardProductIdNoCombo(productTypes: readonly string[]): string | null {
  if (productTypes.includes('combo')) {
    return 'A reward product can\'t be of type "combo".';
  }
  return null;
}

export interface RewardConstraintInput {
  readonly rewardType: RewardType;
  readonly requiredPoints: number;
  readonly rewardProductQty: number;
  readonly discount: number;
}

/**
 * The SQL constraints of loyalty.reward (loyalty_reward.py:138-148), ported as
 * plain checks: required points positive, and the product quantity or discount
 * positive depending on the reward type.
 */
export function validateRewardConstraints(input: RewardConstraintInput): string[] {
  const errors: string[] = [];
  if (!(input.requiredPoints > 0)) {
    errors.push('The required points for a reward must be strictly positive.');
  }
  if (input.rewardType === 'product' && !(input.rewardProductQty > 0)) {
    errors.push('The reward product quantity must be strictly positive.');
  }
  if (input.rewardType === 'discount' && !(input.discount > 0)) {
    errors.push('The discount must be strictly positive.');
  }
  return errors;
}
