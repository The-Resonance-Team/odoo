import { describe, expect, test } from 'bun:test';

import {
  computeRewardProductDomain,
  findAllCategoryChildren,
  getActiveProductsDomain,
  getDiscountProductDomain,
  getDiscountProductValues,
  planAllDiscountProducts,
  searchRewardProductIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/loyalty/models/loyalty_reward.py.

const children = new Map<bigint, readonly bigint[]>([
  [1n, [2n, 3n]],
  [2n, [4n]],
]);

describe('_find_all_category_children (loyalty_reward.py:155-161)', () => {
  test('depth first, children only', () => {
    expect(findAllCategoryChildren(1n, children)).toEqual([2n, 4n, 3n]);
    expect(findAllCategoryChildren(4n, children)).toEqual([]);
  });
});

describe('_get_discount_product_domain (loyalty_reward.py:162-179)', () => {
  const base = {
    discountProductIds: [],
    discountProductCategoryId: null,
    childrenByParent: children,
    discountProductTagId: null,
    customDomain: null,
  };
  test('no condition is the TRUE domain', () => {
    expect(getDiscountProductDomain(base)).toEqual([]);
  });
  test('each condition is a leaf', () => {
    expect(getDiscountProductDomain({ ...base, discountProductIds: [5n, 6n] })).toEqual([
      ['id', 'in', [5n, 6n]],
    ]);
    expect(getDiscountProductDomain({ ...base, discountProductCategoryId: 1n })).toEqual([
      ['categ_id', 'in', [2n, 4n, 3n, 1n]],
    ]);
    expect(getDiscountProductDomain({ ...base, discountProductTagId: 9n })).toEqual([
      ['all_product_tag_ids', 'in', 9n],
    ]);
  });
  test('conditions are ORed and the custom domain is ANDed', () => {
    expect(
      getDiscountProductDomain({
        ...base,
        discountProductIds: [5n],
        discountProductTagId: 9n,
      }),
    ).toEqual(['|', ['id', 'in', [5n]], ['all_product_tag_ids', 'in', 9n]]);
    expect(
      getDiscountProductDomain({
        ...base,
        discountProductIds: [5n],
        customDomain: [['sale_ok', '=', true]],
      }),
    ).toEqual([
      ['id', 'in', [5n]],
      ['sale_ok', '=', true],
    ]);
  });
});

describe('_get_active_products_domain (loyalty_reward.py:180-195)', () => {
  test('keeps the Odoo prefix order', () => {
    expect(getActiveProductsDomain()).toEqual([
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
    ]);
  });
});

describe('_compute_reward_product_domain and _compute_all_discount_product_ids (196-232)', () => {
  const domain = [['id', 'in', [5n]]] as const;
  test('the config parameter decides between null and the JSON domain', () => {
    expect(computeRewardProductDomain({ computeAllDiscountProducts: true, domain: [] })).toBe(
      'null',
    );
    expect(computeRewardProductDomain({ computeAllDiscountProducts: false, domain })).toBe(
      '[["id","in",[5]]]',
    );
  });
  test('all products or a search', () => {
    expect(planAllDiscountProducts({ computeAllDiscountProducts: true, domain })).toEqual({
      kind: 'search',
      domain,
    });
    expect(planAllDiscountProducts({ computeAllDiscountProducts: false, domain })).toEqual({
      kind: 'all',
    });
  });
});

describe('_search_reward_product_ids (loyalty_reward.py:244-254)', () => {
  test('only the in operator is implemented', () => {
    expect(searchRewardProductIds('in', [1n])).toEqual([
      '&',
      ['reward_type', '=', 'product'],
      '|',
      ['reward_product_id', 'in', [1n]],
      ['reward_product_tag_id.product_ids', 'in', [1n]],
    ]);
    expect(searchRewardProductIds('=', 1n)).toBeNull();
  });
});

describe('_get_discount_product_values (loyalty_reward.py:392-404)', () => {
  test('a service product per reward, with no tax', () => {
    expect(getDiscountProductValues([{ description: 'A' }, { description: 'B' }])).toEqual([
      {
        name: 'A',
        type: 'service',
        sale_ok: false,
        purchase_ok: false,
        lst_price: 0,
        taxes_id: [],
        supplier_taxes_id: [],
      },
      {
        name: 'B',
        type: 'service',
        sale_ok: false,
        purchase_ok: false,
        lst_price: 0,
        taxes_id: [],
        supplier_taxes_id: [],
      },
    ]);
  });
});
