// Pure ports of the loyalty.reward product domains and values of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_reward.py (pinned
// 67611077d3ee):
//   _find_all_category_children            :155-161
//   _get_discount_product_domain           :162-179
//   _get_active_products_domain            :180-195
//   _compute_reward_product_domain         :196-211
//   _compute_all_discount_product_ids      :212-232
//   _search_reward_product_ids             :244-254
//   _get_discount_product_values           :392-404
// The product search and the Python literal_eval of the Char domain stay in
// the caller: the port takes the custom domain already parsed.

import type { Domain } from './domain';
import { andDomains, orDomains, TRUE_DOMAIN } from './domain';

/**
 * _find_all_category_children (loyalty_reward.py:155-161): every descendant of
 * a category, depth first, without the category itself. Odoo walks the
 * `child_id` recordset recursively; the port takes the children by parent.
 */
export function findAllCategoryChildren(
  categoryId: bigint,
  childrenByParent: ReadonlyMap<bigint, readonly bigint[]>,
  childIds: bigint[] = [],
): bigint[] {
  for (const childId of childrenByParent.get(categoryId) ?? []) {
    childIds.push(childId);
    findAllCategoryChildren(childId, childrenByParent, childIds);
  }
  return childIds;
}

export interface DiscountProductDomainInput {
  readonly discountProductIds: readonly bigint[];
  readonly discountProductCategoryId: bigint | null;
  readonly childrenByParent: ReadonlyMap<bigint, readonly bigint[]>;
  readonly discountProductTagId: bigint | null;
  /** `discount_product_domain` after literal_eval; `[]` means no extra domain. */
  readonly customDomain: Domain | null;
}

/**
 * _get_discount_product_domain (loyalty_reward.py:162-179): OR of the product,
 * category (with all its children) and tag conditions, ANDed with the custom
 * domain when it is not empty. With no condition it is the TRUE domain.
 */
export function getDiscountProductDomain(input: DiscountProductDomainInput): Domain {
  const constrains: Domain[] = [];
  if (input.discountProductIds.length > 0) {
    constrains.push([['id', 'in', input.discountProductIds]]);
  }
  if (input.discountProductCategoryId !== null) {
    const categoryIds = findAllCategoryChildren(
      input.discountProductCategoryId,
      input.childrenByParent,
    );
    categoryIds.push(input.discountProductCategoryId);
    constrains.push([['categ_id', 'in', categoryIds]]);
  }
  if (input.discountProductTagId !== null) {
    constrains.push([['all_product_tag_ids', 'in', input.discountProductTagId]]);
  }
  let domain = constrains.length > 0 ? orDomains(constrains) : TRUE_DOMAIN;
  if (input.customDomain && input.customDomain.length > 0) {
    domain = andDomains([domain, input.customDomain]);
  }
  return domain;
}

/** _get_active_products_domain (loyalty_reward.py:180-195). */
export function getActiveProductsDomain(): Domain {
  return [
    '|',
    ['reward_type', '!=', 'product'],
    '&',
    ['reward_type', '=', 'product'],
    '|',
    '&',
    ['reward_product_tag_id', '=', false],
    ['reward_product_id.active', '=', true],
    '&',
    ['reward_product_tag_id', '!=', false],
    ['reward_product_ids.active', '=', true],
  ];
}

export interface RewardProductDomainInput {
  /** `ir.config_parameter` `loyalty.compute_all_discount_product_ids`, default true. */
  readonly computeAllDiscountProducts: boolean;
  readonly domain: Domain;
}

/**
 * _compute_reward_product_domain (loyalty_reward.py:196-211): "null" when the
 * configuration computes all discount products, else the JSON list of the
 * domain.
 */
export function computeRewardProductDomain(input: RewardProductDomainInput): string {
  if (input.computeAllDiscountProducts) {
    return 'null';
  }
  // Odoo ids are ints; the port's bigint ids are serialized as numbers.
  return JSON.stringify(
    input.domain.map((item) => (typeof item === 'string' ? item : [...item])),
    (_key, value: unknown) => (typeof value === 'bigint' ? Number(value) : value),
  );
}

export type AllDiscountProductsPlan =
  | { readonly kind: 'search'; readonly domain: Domain }
  | { readonly kind: 'all' };

/**
 * _compute_all_discount_product_ids (loyalty_reward.py:212-232): search the
 * discount domain when configured, otherwise take every product.
 */
export function planAllDiscountProducts(input: RewardProductDomainInput): AllDiscountProductsPlan {
  return input.computeAllDiscountProducts
    ? { kind: 'search', domain: input.domain }
    : { kind: 'all' };
}

/**
 * _search_reward_product_ids (loyalty_reward.py:244-254): only the `in`
 * operator is supported, anything else is NotImplemented (`null`).
 */
export function searchRewardProductIds(operator: string, value: unknown): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  return [
    '&',
    ['reward_type', '=', 'product'],
    '|',
    ['reward_product_id', operator, value],
    ['reward_product_tag_id.product_ids', operator, value],
  ];
}

export interface DiscountProductValues {
  readonly name: string;
  readonly type: 'service';
  readonly sale_ok: false;
  readonly purchase_ok: false;
  readonly lst_price: 0;
  readonly taxes_id: readonly never[];
  readonly supplier_taxes_id: readonly never[];
}

/**
 * _get_discount_product_values (loyalty_reward.py:392-404): the service
 * product created to carry each reward's discount, with no tax.
 */
export function getDiscountProductValues(
  rewards: readonly { readonly description: string }[],
): DiscountProductValues[] {
  return rewards.map((reward) => ({
    name: reward.description,
    type: 'service',
    sale_ok: false,
    purchase_ok: false,
    lst_price: 0,
    taxes_id: [],
    supplier_taxes_id: [],
  }));
}
