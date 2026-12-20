import { describe, expect, test } from 'bun:test';

import {
  canReturnContent,
  DISCOUNT_PLACEHOLDER,
  GIFT_CARD_PLACEHOLDER,
  getProductPlaceholderFilename,
  REWARD_IMAGE_FIELDS,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/product_product.py.

describe('canReturnContent (product_product.py:9-24)', () => {
  test('reward product images are readable by public users', () => {
    for (const fieldName of REWARD_IMAGE_FIELDS) {
      expect(canReturnContent({ fieldName, isRewardProduct: true, superCanReturn: false })).toBe(
        true,
      );
    }
  });

  test('other fields and non reward products keep the base decision', () => {
    expect(
      canReturnContent({ fieldName: 'name', isRewardProduct: true, superCanReturn: false }),
    ).toBe(false);
    expect(
      canReturnContent({ fieldName: 'image_1920', isRewardProduct: false, superCanReturn: false }),
    ).toBe(false);
    expect(
      canReturnContent({ fieldName: 'image_1920', isRewardProduct: false, superCanReturn: true }),
    ).toBe(true);
    expect(canReturnContent({ fieldName: null, isRewardProduct: true, superCanReturn: true })).toBe(
      true,
    );
  });
});

describe('getProductPlaceholderFilename (product_product.py:26-49)', () => {
  test('gift card reward products get the gift card image', () => {
    expect(
      getProductPlaceholderFilename({
        isRewardProduct: true,
        isGiftCardRewardProduct: true,
        superFilename: 'product/static/img/placeholder.png',
      }),
    ).toBe(GIFT_CARD_PLACEHOLDER);
  });

  test('other reward products get the discount thumbnail', () => {
    expect(
      getProductPlaceholderFilename({
        isRewardProduct: true,
        isGiftCardRewardProduct: false,
        superFilename: 'product/static/img/placeholder.png',
      }),
    ).toBe(DISCOUNT_PLACEHOLDER);
  });

  test('non reward products keep the base placeholder', () => {
    expect(
      getProductPlaceholderFilename({
        isRewardProduct: false,
        isGiftCardRewardProduct: false,
        superFilename: 'product/static/img/placeholder.png',
      }),
    ).toBe('product/static/img/placeholder.png');
  });
});
