import { describe, expect, test } from 'bun:test';

import {
  getCardLoadFields,
  getLoyaltyTmplIdsToLoad,
  getPosOrderLineFields,
  getPosProductFields,
  getRuleLoadFields,
  getSpecialDisplayProductTmplIds,
  getSpecialProductVariantIds,
} from '../index';

// Odoo 20 source: addons/pos_loyalty/models/ (product_product.py,
// product_template.py, pos_config.py, pos_order_line.py, loyalty_card.py,
// loyalty_rule.py).

describe('pos payload field lists', () => {
  test('the card fields', () => {
    expect(getCardLoadFields()).toEqual([
      'partner_id',
      'code',
      'points',
      'points_display',
      'program_id',
      'expiration_date',
      'write_date',
      'source_pos_order_id',
    ]);
  });

  test('the rule fields', () => {
    const fields = getRuleLoadFields();
    expect(fields).toContain('valid_product_ids');
    expect(fields).toContain('any_product');
    expect(fields).toContain('promo_barcode');
    expect(fields.length).toBe(12);
  });

  test('the order line extension appends the loyalty fields', () => {
    expect(getPosOrderLineFields(['price_unit'])).toEqual([
      'price_unit',
      'is_reward_line',
      'reward_id',
      'points_cost',
      'card_id',
      'gift_card_vals',
    ]);
  });
});

describe('product.product._load_pos_data_fields (product_product.py:7-18)', () => {
  test('adds product tags and only real reward-domain fields', () => {
    expect(
      getPosProductFields({
        baseFields: ['name', 'list_price'],
        rewardDomainFields: new Set(['name', 'all_product_tag_ids', 'color', 'unknown']),
        productFieldNames: new Set(['name', 'color']),
      }),
    ).toEqual(['name', 'list_price', 'all_product_tag_ids', 'color']);
  });

  test('no reward field keeps the base list plus tags', () => {
    expect(
      getPosProductFields({
        baseFields: ['name'],
        rewardDomainFields: new Set(),
        productFieldNames: new Set(),
      }),
    ).toEqual(['name', 'all_product_tag_ids']);
  });
});

describe('product.product._load_pos_data_read (product_product.py:20-32)', () => {
  test('flags the first variant of reward templates not loaded by the POS', () => {
    expect(
      getSpecialProductVariantIds({
        rewardProductTmplIds: [1n, 2n],
        matchingTmplIds: [2n],
        firstVariantIdByTmpl: new Map([
          [1n, 11n],
          [2n, 22n],
        ]),
      }),
    ).toEqual([11n]);
  });

  test('nothing is flagged when every reward template is loaded', () => {
    expect(
      getSpecialProductVariantIds({
        rewardProductTmplIds: [1n],
        matchingTmplIds: [1n],
        firstVariantIdByTmpl: new Map([[1n, 11n]]),
      }),
    ).toEqual([]);
  });
});

describe('product_template._load_pos_metadata (product_template.py:7-20)', () => {
  test('reward and trigger templates are loaded when readable, deduplicated and sorted', () => {
    expect(
      getLoyaltyTmplIdsToLoad({
        rewardProductTmplIds: [3n, 1n],
        triggerProductTmplIds: [2n],
        readableIds: [1n, 2n],
      }),
    ).toEqual([1n, 2n]);
  });
});

describe('pos_config._load_pos_data_read (pos_config.py:28-46)', () => {
  test('the special display templates are the loyalty and eWallet trigger products', () => {
    expect(
      getSpecialDisplayProductTmplIds({
        loyaltyProductIds: [10n, 11n],
        ewalletTriggerProductIds: [12n],
        tmplIdOfProduct: new Map([
          [10n, 1n],
          [11n, 2n],
          [12n, 2n],
        ]),
      }),
    ).toEqual([1n, 2n]);
  });
});
