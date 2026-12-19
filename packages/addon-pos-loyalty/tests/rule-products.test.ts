import { describe, expect, test } from 'bun:test';

import {
  getValidProductGroupKey,
  getValidProductGroupParts,
  getValidProductSearchDomain,
  isAnyProductGroup,
} from '../index';

// Odoo 20 source: addons/pos_loyalty/models/loyalty_rule.py:50-63.

describe('_compute_valid_product_ids (loyalty_rule.py:50-63)', () => {
  test('the grouping key normalizes the two default domains', () => {
    expect(
      getValidProductGroupParts({
        productIds: [],
        productCategoryId: null,
        productTagId: null,
        productDomain: '[]',
      }).productDomain,
    ).toBe('');
    expect(
      getValidProductGroupParts({
        productIds: [],
        productCategoryId: null,
        productTagId: null,
        productDomain: "[['sale_ok', '=', True]]",
      }).productDomain,
    ).toBe('');
    expect(
      getValidProductGroupParts({
        productIds: [],
        productCategoryId: null,
        productTagId: null,
        productDomain: "[['name', 'ilike', 'x']]",
      }).productDomain,
    ).toBe("[['name', 'ilike', 'x']]");
  });

  test('a key is stable for equal parts and a group is any-product only when empty', () => {
    const parts = {
      productIds: [1n, 2n],
      productCategoryId: 3n,
      productTagId: null,
      productDomain: '',
    };
    expect(getValidProductGroupKey(parts)).toBe(getValidProductGroupKey({ ...parts }));
    expect(getValidProductGroupKey(parts)).not.toBe(
      getValidProductGroupKey({ ...parts, productIds: [1n] }),
    );
    expect(
      isAnyProductGroup({
        productIds: [],
        productCategoryId: null,
        productTagId: null,
        productDomain: '',
      }),
    ).toBe(true);
    expect(isAnyProductGroup(parts)).toBe(false);
  });

  test('the search domain ANDs the POS filter with the rule domain', () => {
    expect(
      getValidProductSearchDomain({
        productIds: [],
        productCategoryId: null,
        productTagId: null,
        customDomain: null,
      }),
    ).toEqual([['available_in_pos', '=', true]]);
    expect(
      getValidProductSearchDomain({
        productIds: [1n],
        productCategoryId: null,
        productTagId: null,
        customDomain: null,
      }),
    ).toEqual([
      ['available_in_pos', '=', true],
      ['id', 'in', [1n]],
    ]);
    expect(
      getValidProductSearchDomain({
        productIds: [],
        productCategoryId: 7n,
        productTagId: 8n,
        customDomain: [['sale_ok', '=', true]],
      }),
    ).toEqual([
      ['available_in_pos', '=', true],
      '|',
      ['categ_id', 'child_of', 7n],
      ['all_product_tag_ids', 'in', 8n],
      ['sale_ok', '=', true],
    ]);
  });
});
