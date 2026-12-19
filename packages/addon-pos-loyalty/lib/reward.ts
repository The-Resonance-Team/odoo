// Pure ports of the pos_loyalty extensions of loyalty.reward in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/loyalty_reward.py (pinned
// 67611077d3ee):
//   _get_pos_points_cost              :14-44
//   _load_pos_data_domain             :47-61
//   _load_pos_data_fields             :64-68
//   _get_reward_product_domain_fields :77-91
//   _replace_ilike_with_in            :93-110
//   _parse_domain                     :112-117
//   unlink                            :119-122
// Recordsets, product searches and writes stay in the caller.

import type { Domain } from '@odoo/addon-loyalty';
import { andDomains, orDomains } from '@odoo/addon-loyalty';
import { roundCurrency } from '@odoo/pkg-currency';

/** A reward line as the points-cost computation reads it. */
export interface RewardCostLine {
  readonly qty: number;
  readonly priceSubtotalIncl: number;
}

export interface RewardCostInput {
  readonly clearWallet: boolean;
  readonly programIsPaymentProgram: boolean;
  readonly discount: number;
  readonly rewardType: string;
  readonly rewardProductQty: number;
  readonly requiredPoints: number;
  readonly discountMode: string;
  /** res.currency.rounding of the reward currency. */
  readonly currencyRounding: number;
  readonly rewardLines: readonly RewardCostLine[];
  readonly availablePoints: number;
}

/**
 * _get_pos_points_cost (loyalty_reward.py:14-44), mirroring the pointsCost
 * part of getRewardLines (loyalty_reward.js:21-156): a clear-wallet reward
 * costs every available point; a payment program costs the paid amount over
 * its discount; a product reward costs the points of each started product
 * quantity; a per-point discount costs the reduction over its discount,
 * currency-rounded; anything else costs its required points.
 */
export function getPosPointsCost(input: RewardCostInput): number {
  if (input.clearWallet) {
    return input.availablePoints;
  }
  if (input.programIsPaymentProgram) {
    if (!input.discount) {
      return 0;
    }
    const paid = -input.rewardLines.reduce((sum, line) => sum + line.priceSubtotalIncl, 0);
    return paid / input.discount;
  }
  if (input.rewardType === 'product') {
    if (!input.rewardProductQty) {
      return 0;
    }
    const qty = input.rewardLines.reduce((sum, line) => sum + line.qty, 0);
    return Math.ceil(qty / input.rewardProductQty) * input.requiredPoints;
  }
  if (input.discountMode === 'per_point') {
    if (!input.discount) {
      return 0;
    }
    const reduction = -input.rewardLines.reduce((sum, line) => sum + line.priceSubtotalIncl, 0);
    return roundCurrency(reduction / input.discount, input.currencyRounding);
  }
  return input.requiredPoints;
}

/**
 * _load_pos_data_domain (loyalty_reward.py:47-61): the rewards of the config's
 * programs, keeping non-product rewards and product rewards whose product is
 * active or whose tag links an active product or template.
 */
export function getRewardLoadDomain(programIds: readonly bigint[]): Domain {
  const rewardProductTagDomain: Domain = [
    ['reward_product_tag_id', '!=', false],
    '|',
    ['reward_product_tag_id.product_template_ids.active', '=', true],
    ['reward_product_tag_id.product_product_ids.active', '=', true],
  ];
  return andDomains([
    [['program_id', 'in', programIds]],
    orDomains([
      [['reward_type', '!=', 'product']],
      [['reward_product_id.active', '=', true]],
      rewardProductTagDomain,
    ]),
  ]);
}

/** _load_pos_data_fields (loyalty_reward.py:64-68): the POS payload fields. */
export function getRewardLoadFields(): readonly string[] {
  return [
    'description',
    'program_id',
    'reward_type',
    'required_points',
    'clear_wallet',
    'currency_id',
    'discount',
    'discount_mode',
    'discount_applicability',
    'all_discount_product_ids',
    'is_global_discount',
    'discount_max_amount',
    'discount_line_product_id',
    'reward_product_id',
    'multi_product',
    'reward_product_ids',
    'reward_product_qty',
    'reward_product_uom_id',
    'reward_product_domain',
  ];
}

/** One three-element condition of an Odoo domain. */
export type DomainCondition = readonly [string, string, unknown];

/**
 * _parse_domain (loyalty_reward.py:112-117): the three-element conditions by
 * their index in the domain list; operators and nested groups are dropped.
 */
export function parseDomain(domain: readonly unknown[]): Map<number, DomainCondition> {
  const parsed = new Map<number, DomainCondition>();
  domain.forEach((condition, index) => {
    if (Array.isArray(condition) && condition.length === 3) {
      parsed.set(index, condition as unknown as DomainCondition);
    }
  });
  return parsed;
}

/** The product field data the ilike replacement reads. */
export interface ProductFieldRef {
  readonly type: string;
  /** The comodel, for the many2one/many2many replacement. */
  readonly comodelName?: string;
}

/**
 * _replace_ilike_with_in (loyalty_reward.py:93-110): on many2one/many2many
 * product fields, an ilike condition becomes in (not in for not ilike) with
 * the ids whose display name matches. The field lookup and the search are the
 * caller's; the unchanged "null" domain stays the string "null".
 */
export function replaceIlikeWithIn(
  domainStr: string,
  fields: ReadonlyMap<string, ProductFieldRef>,
  searchMatchingIds: (comodelName: string, value: unknown) => readonly (bigint | number)[],
): string {
  if (domainStr === 'null') {
    return domainStr;
  }
  const domain = JSON.parse(domainStr) as unknown[];
  for (const [index, condition] of parseDomain(domain)) {
    const [fieldName, operator, value] = condition;
    const field = fields.get(fieldName);
    if (
      field &&
      (field.type === 'many2one' || field.type === 'many2many') &&
      (operator === 'ilike' || operator === 'not ilike')
    ) {
      // The domain is JSON: Odoo ids are JSON numbers, so bigint ids are
      // narrowed exactly as the JSON round trip of the payload does.
      const matchingIds = searchMatchingIds(field.comodelName ?? '', value).map(Number);
      const newOperator = operator === 'ilike' ? 'in' : 'not in';
      domain[index] = [fieldName, newOperator, matchingIds];
    }
  }
  return JSON.stringify(domain);
}

/**
 * _get_reward_product_domain_fields (loyalty_reward.py:77-91): every product
 * field referenced by the reward domains of a config's programs, so the POS
 * product payload carries them for client-side domain evaluation.
 */
export function getRewardProductDomainFields(domains: readonly string[]): Set<string> {
  const fields = new Set<string>();
  for (const domainStr of domains) {
    if (domainStr === 'null') {
      continue;
    }
    for (const condition of parseDomain(JSON.parse(domainStr) as unknown[]).values()) {
      fields.add(condition[0]);
    }
  }
  return fields;
}

/**
 * unlink (loyalty_reward.py:119-122): a single reward still referenced by a
 * saved order line is archived instead of deleted (the UI offers no archive
 * action); anything else is unlinked.
 */
export function planRewardUnlink(input: {
  readonly rewardCount: number;
  readonly usedInOrderLine: boolean;
}): 'archive' | 'unlink' {
  return input.rewardCount === 1 && input.usedInOrderLine ? 'archive' : 'unlink';
}
