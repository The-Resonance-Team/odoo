// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_feed.py:63-410
// odoo-old/addons/website_sale/utils.py
import { describe, expect, test } from 'bun:test';

import {
  computeFeedLangId,
  computeFeedUrl,
  formatGmcEffectiveDate,
  formatGmcPrice,
  isZeroAtPrecision,
  prepareGmcAdditionalInfo,
  prepareGmcIdentifier,
  prepareGmcImageLinks,
  prepareGmcPriceInfo,
  prepareGmcStockInfo,
  prepareGmcWeightInfo,
  roundHalfUp,
  urljoin,
} from '../index';

import type { GmcCurrency } from '../index';

const currency: GmcCurrency = {
  name: 'USD',
  round: (value) => Math.round(value * 100) / 100,
};

describe('GMC formatting (utils.py, product_feed.py:73-93)', () => {
  test('a price is the rounded amount and the currency name', () => {
    expect(formatGmcPrice(10.5, currency)).toBe('10.5 USD');
    expect(formatGmcPrice(10, currency)).toBe('10 USD');
  });

  test('urljoin keeps exactly one slash', () => {
    expect(urljoin('https://shop.example.com/', '/shop')).toBe('https://shop.example.com/shop');
    expect(urljoin('https://shop.example.com', 'shop')).toBe('https://shop.example.com/shop');
  });

  test('the feed URL carries the id and access token', () => {
    expect(
      computeFeedUrl({
        baseUrl: 'https://shop.example.com',
        feedId: 3,
        accessToken: 'abc',
        target: 'gmc',
      }),
    ).toBe('https://shop.example.com/gmc.xml?feed_id=3&access_token=abc');
    expect(() =>
      computeFeedUrl({ baseUrl: '', feedId: 1, accessToken: 'a', target: 'other' }),
    ).toThrow('Unsupported feed target: other');
  });

  test('the language falls back to the website default', () => {
    expect(computeFeedLangId(false, 2)).toBe(2);
    expect(computeFeedLangId(5, 2)).toBe(5);
  });
});

describe('_prepare_gmc_identifier and image links (product_feed.py:257-288)', () => {
  test('a barcode becomes the GTIN', () => {
    expect(prepareGmcIdentifier('123456')).toEqual({ gtin: '123456', identifier_exists: 'yes' });
    expect(prepareGmcIdentifier(false)).toEqual({ identifier_exists: 'no' });
  });

  test('the main image is required and at most ten extra images are kept', () => {
    const links = prepareGmcImageLinks({
      baseUrl: 'https://shop.example.com',
      hasMainImage: true,
      mainImageUrl: '/web/image/product.product/1/image_1920',
      extraImageUrls: Array.from({ length: 12 }, (_, index) => `/extra/${index}`),
    });
    expect(links.image_link).toBe(
      'https://shop.example.com/web/image/product.product/1/image_1920',
    );
    expect(links.additional_image_link).toHaveLength(10);
    expect(
      prepareGmcImageLinks({
        baseUrl: 'https://shop.example.com',
        hasMainImage: false,
        mainImageUrl: '/ignored',
        extraImageUrls: [],
      }).image_link,
    ).toBe('');
  });
});

describe('_prepare_gmc_weight_info and _stock_info (product_feed.py:346-364)', () => {
  test('a weight is rendered with its UoM, otherwise nothing', () => {
    expect(prepareGmcWeightInfo(2.5, 'kg')).toEqual({ product_weight: '2.5 kg' });
    expect(prepareGmcWeightInfo(0, 'kg')).toEqual({});
    expect(prepareGmcWeightInfo(false, false)).toEqual({});
  });

  test('availability follows the sold-out flag', () => {
    expect(prepareGmcStockInfo(true)).toEqual({ availability: 'out_of_stock' });
    expect(prepareGmcStockInfo(false)).toEqual({ availability: 'in_stock' });
  });
});

describe('_prepare_gmc_additional_info (product_feed.py:366-410)', () => {
  const base = {
    directAttributes: { color: 'Red' },
    otherAttributes: { weight: '2kg' },
    productType: 'consu',
    categoryDisplayNames: ['Clothes/Shoes', 'B', 'C', 'D', 'E', 'F'],
    tagNames: ['a', 'b', 'c', 'd', 'e', 'f'],
    variantCount: 1,
    templateId: 9,
  };

  test('direct and other attributes become ordered pairs', () => {
    const info = prepareGmcAdditionalInfo(base);
    expect(info.gmc_direct_attributes).toEqual([['color', 'Red']]);
    expect(info.product_detail).toEqual([['weight', '2kg']]);
    expect(info.is_bundle).toBe('no');
  });

  test('categories are limited to five and use > as separator', () => {
    expect(prepareGmcAdditionalInfo(base).product_type).toEqual([
      'Clothes>Shoes',
      'B',
      'C',
      'D',
      'E',
    ]);
  });

  test('tags become custom labels up to five', () => {
    expect(prepareGmcAdditionalInfo(base).custom_label).toEqual([
      ['custom_label_0', 'a'],
      ['custom_label_1', 'b'],
      ['custom_label_2', 'c'],
      ['custom_label_3', 'd'],
      ['custom_label_4', 'e'],
    ]);
  });

  test('a combo is a bundle and several variants share an item group', () => {
    const info = prepareGmcAdditionalInfo({ ...base, productType: 'combo', variantCount: 2 });
    expect(info.is_bundle).toBe('yes');
    expect(info.item_group_id).toBe(9);
  });
});

describe('_prepare_gmc_price_info (product_feed.py:290-344)', () => {
  const combination = {
    preventSale: false,
    listPrice: 100,
    price: 80,
    currency,
    hasDiscountedPrice: false,
  };

  test('a prevented sale is excluded from the feed', () => {
    expect(prepareGmcPriceInfo({ combinationInfo: { ...combination, preventSale: true } })).toEqual(
      {},
    );
  });

  test('the list price is always present', () => {
    expect(prepareGmcPriceInfo({ combinationInfo: combination })).toEqual({ price: '100 USD' });
  });

  test('a discounted price adds the sale price and its UTC effective dates', () => {
    expect(
      prepareGmcPriceInfo({
        combinationInfo: {
          ...combination,
          hasDiscountedPrice: true,
          discountStartDate: new Date('2026-12-01T08:30:00Z'),
          discountEndDate: new Date('2026-12-31T20:00:00Z'),
        },
      }),
    ).toEqual({
      price: '100 USD',
      sale_price: '80 USD',
      sale_price_effective_date: '2026-12-01T08:30+00:00/2026-12-31T20:00+00:00',
    });
  });

  test('a supported base measure is multiplied by the base unit count', () => {
    expect(
      prepareGmcPriceInfo({
        combinationInfo: { ...combination, baseUnitName: '750ml' },
        productBaseUnitCount: 6,
      }),
    ).toEqual({
      price: '100 USD',
      unit_pricing_measure: '4500ml',
      unit_pricing_base_measure: '750ml',
    });
  });

  test('an unsupported unit or a zero count adds no comparison price', () => {
    expect(
      prepareGmcPriceInfo({
        combinationInfo: { ...combination, baseUnitName: 'Pack' },
        productBaseUnitCount: 6,
      }),
    ).toEqual({ price: '100 USD' });
    expect(
      prepareGmcPriceInfo({
        combinationInfo: { ...combination, baseUnitName: '750ml' },
        productBaseUnitCount: 0,
      }),
    ).toEqual({ price: '100 USD' });
  });

  test('the base count defaults to one', () => {
    expect(
      prepareGmcPriceInfo({
        combinationInfo: { ...combination, baseUnitName: 'ml' },
        productBaseUnitCount: 500,
      }).unit_pricing_base_measure,
    ).toBe('1ml');
  });
});

describe('Odoo float helpers (odoo/tools/float_utils.py)', () => {
  test('HALF-UP rounding corrects float representation errors', () => {
    expect(roundHalfUp(2.675, 2)).toBe(2.68);
    expect(roundHalfUp(2.5, 0)).toBe(3);
    expect(roundHalfUp(-2.5, 0)).toBe(-3);
  });

  test('zero at a precision means smaller than the precision unit', () => {
    expect(isZeroAtPrecision(0.004, 2)).toBe(true);
    expect(isZeroAtPrecision(0.005, 2)).toBe(false);
    expect(isZeroAtPrecision(0, 2)).toBe(true);
  });

  test('effective dates are written in naive UTC minutes', () => {
    expect(formatGmcEffectiveDate(new Date('2026-12-01T08:30:59Z'))).toBe('2026-12-01T08:30+00:00');
  });
});
