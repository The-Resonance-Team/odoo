import { describe, expect, test } from 'bun:test';

import {
  getPosPointsCost,
  getRewardLoadDomain,
  getRewardLoadFields,
  getRewardProductDomainFields,
  parseDomain,
  planRewardUnlink,
  replaceIlikeWithIn,
} from '../index';
import type { ProductFieldRef, RewardCostInput } from '../index';

// Odoo 20 source: addons/pos_loyalty/models/loyalty_reward.py and its JS mirror
// static/src/app/models/loyalty_reward.js. Expected values are transcribed from
// tests/test_pos_loyalty_points.py, tests/test_loyalty_mirror.py and the source.

function cost(overrides: Partial<RewardCostInput> = {}): RewardCostInput {
  return {
    clearWallet: false,
    programIsPaymentProgram: false,
    discount: 10,
    rewardType: 'discount',
    rewardProductQty: 1,
    requiredPoints: 5,
    discountMode: 'percent',
    currencyRounding: 0.01,
    rewardLines: [],
    availablePoints: 100,
    ...overrides,
  };
}

describe('_get_pos_points_cost (loyalty_reward.py:14-44)', () => {
  test('a clear-wallet reward costs every available point', () => {
    expect(getPosPointsCost(cost({ clearWallet: true, availablePoints: 42 }))).toBe(42);
  });

  test('a payment program costs the paid amount over its discount', () => {
    expect(
      getPosPointsCost(
        cost({
          programIsPaymentProgram: true,
          discount: 0.5,
          rewardLines: [{ qty: 1, priceSubtotalIncl: -50 }],
        }),
      ),
    ).toBe(100);
    expect(
      getPosPointsCost(
        cost({
          programIsPaymentProgram: true,
          discount: 0,
          rewardLines: [{ qty: 1, priceSubtotalIncl: -50 }],
        }),
      ),
    ).toBe(0);
  });

  test('a product reward costs each started quantity of required points', () => {
    // ceil(5 / 2) * 3 = 9, from test_free_product_cost_depends_on_qty.
    expect(
      getPosPointsCost(
        cost({
          rewardType: 'product',
          rewardProductQty: 2,
          requiredPoints: 3,
          rewardLines: [{ qty: 5, priceSubtotalIncl: 0 }],
        }),
      ),
    ).toBe(9);
    expect(
      getPosPointsCost(
        cost({
          rewardType: 'product',
          rewardProductQty: 0,
          rewardLines: [{ qty: 5, priceSubtotalIncl: 0 }],
        }),
      ),
    ).toBe(0);
  });

  test('a per-point discount costs the reduction over the discount, currency-rounded', () => {
    expect(
      getPosPointsCost(
        cost({
          discountMode: 'per_point',
          discount: 2,
          rewardLines: [{ qty: 1, priceSubtotalIncl: -10 }],
        }),
      ),
    ).toBe(5);
    expect(
      getPosPointsCost(
        cost({
          discountMode: 'per_point',
          discount: 3,
          currencyRounding: 0.01,
          rewardLines: [{ qty: 1, priceSubtotalIncl: -10 }],
        }),
      ),
    ).toBe(3.33);
    expect(
      getPosPointsCost(
        cost({
          discountMode: 'per_point',
          discount: 0,
          rewardLines: [{ qty: 1, priceSubtotalIncl: -10 }],
        }),
      ),
    ).toBe(0);
  });

  test('other discounts cost their required points', () => {
    expect(getPosPointsCost(cost({ discountMode: 'percent' }))).toBe(5);
    expect(getPosPointsCost(cost({ discountMode: 'per_order' }))).toBe(5);
  });
});

describe('_load_pos_data_domain and _load_pos_data_fields (loyalty_reward.py:47-68)', () => {
  test('the trade domain keeps active product rewards and their tag products', () => {
    expect(getRewardLoadDomain([1n])).toEqual([
      ['program_id', 'in', [1n]],
      '|',
      '|',
      ['reward_type', '!=', 'product'],
      ['reward_product_id.active', '=', true],
      ['reward_product_tag_id', '!=', false],
      '|',
      ['reward_product_tag_id.product_template_ids.active', '=', true],
      ['reward_product_tag_id.product_product_ids.active', '=', true],
    ]);
  });

  test('the payload fields are the POS reward fields', () => {
    const fields = getRewardLoadFields();
    expect(fields).toContain('reward_product_domain');
    expect(fields).toContain('discount_applicability');
    expect(fields).toContain('all_discount_product_ids');
    expect(fields.length).toBe(19);
  });
});

describe('_parse_domain and _replace_ilike_with_in (loyalty_reward.py:93-117)', () => {
  test('only three-element conditions are parsed, by their index', () => {
    const parsed = parseDomain([
      ['name', 'ilike', 'pen'],
      '|',
      ['id', '=', 3],
      ['categ_id', 'ilike', 'Foo', 'extra'],
    ]);
    expect([...parsed.keys()]).toEqual([0, 2]);
    expect(parsed.get(0)).toEqual(['name', 'ilike', 'pen']);
  });

  test('ilike on relation fields becomes in with the matching ids', () => {
    const fields = new Map<string, ProductFieldRef>([
      ['name', { type: 'many2one', comodelName: 'product.template' }],
      ['categ_id', { type: 'many2many', comodelName: 'product.category' }],
      ['id', { type: 'integer' }],
    ]);
    const searched: string[] = [];
    const result = replaceIlikeWithIn(
      JSON.stringify([
        ['name', 'ilike', 'pen'],
        ['categ_id', 'not ilike', 'Foo'],
        ['id', 'ilike', '3'],
      ]),
      fields,
      (comodel, value) => {
        searched.push(comodel + ':' + String(value));
        return comodel === 'product.template' ? [1n, 2n] : [7n];
      },
    );
    expect(JSON.parse(result)).toEqual([
      ['name', 'in', [1, 2]],
      ['categ_id', 'not in', [7]],
      ['id', 'ilike', '3'],
    ]);
    expect(searched).toEqual(['product.template:pen', 'product.category:Foo']);
  });

  test('the null domain is left alone and other operators are untouched', () => {
    expect(replaceIlikeWithIn('null', new Map(), () => [])).toBe('null');
    const domain = JSON.stringify([['name', '=', 'pen']]);
    expect(
      replaceIlikeWithIn(
        domain,
        new Map([['name', { type: 'many2one', comodelName: 'x' }]]),
        () => [1n],
      ),
    ).toBe(domain);
  });
});

describe('_get_reward_product_domain_fields (loyalty_reward.py:77-91)', () => {
  test('collects the fields of every non-null domain', () => {
    expect([
      ...getRewardProductDomainFields([
        JSON.stringify([['name', 'ilike', 'x']]),
        'null',
        JSON.stringify([['categ_id', 'child_of', 1], '|', ['sale_ok', '=', true]]),
      ]),
    ]).toEqual(['name', 'categ_id', 'sale_ok']);
    expect([...getRewardProductDomainFields(['[]', 'null'])]).toEqual([]);
  });
});

describe('unlink (loyalty_reward.py:119-122)', () => {
  test('a single used reward is archived, anything else unlinked', () => {
    expect(planRewardUnlink({ rewardCount: 1, usedInOrderLine: true })).toBe('archive');
    expect(planRewardUnlink({ rewardCount: 1, usedInOrderLine: false })).toBe('unlink');
    expect(planRewardUnlink({ rewardCount: 2, usedInOrderLine: true })).toBe('unlink');
  });
});
