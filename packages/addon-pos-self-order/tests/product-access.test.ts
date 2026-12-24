import { describe, expect, test } from 'bun:test';

import {
  canReturnPosCategoryImageContent,
  canReturnProductImageContent,
  canReturnProductTagImageContent,
  canReturnProductTemplateImageContent,
  collectSelfOrderProductTemplateIds,
  computeSelfOrderVisible,
  isProductTemplateIncludedInSelfOrderDomain,
  selfOrderAvailableAfterWrite,
  shouldNotifyProductAvailability,
  sortSelfOrderProducts,
} from '../index';

describe('product self-order access and metadata', () => {
  // Sources: product_template.py, product_product.py, product_tag.py, pos_category.py;
  // test_self_order_common.py test_self_order_products_sorting_order.
  test('products sort by favorite desc, pos_sequence, then name', () => {
    const products = [
      { id: 1, name: 'Coca-Cola', isFavorite: false, posSequence: 20 },
      { id: 2, name: 'Desk Organizer', isFavorite: true, posSequence: 20 },
      { id: 3, name: 'Ketchup', isFavorite: false, posSequence: 5 },
      { id: 4, name: 'Fanta', isFavorite: false, posSequence: 10 },
      { id: 5, name: 'Free', isFavorite: true, posSequence: 10 },
    ];
    expect(sortSelfOrderProducts(products).map((product) => product.id)).toEqual([5, 2, 3, 4, 1]);
    expect(
      sortSelfOrderProducts([
        { id: 2, name: 'Beta', isFavorite: false, posSequence: 1 },
        { id: 1, name: 'Alpha', isFavorite: false, posSequence: 1 },
      ]).map((product) => product.id),
    ).toEqual([1, 2]);
  });

  test('available-in-pos write and visible flag', () => {
    expect(selfOrderAvailableAfterWrite({ availableInPos: false, selfOrderAvailable: true })).toBe(
      false,
    );
    expect(selfOrderAvailableAfterWrite({ availableInPos: true, selfOrderAvailable: true })).toBe(
      true,
    );
    expect(selfOrderAvailableAfterWrite({ selfOrderAvailable: true })).toBe(true);
    expect(computeSelfOrderVisible(0)).toBe(false);
    expect(computeSelfOrderVisible(2)).toBe(true);
  });

  test('image content access per model', () => {
    expect(canReturnProductTemplateImageContent('image_128', true)).toBe(true);
    expect(canReturnProductTemplateImageContent('image_1024', true)).toBe(false);
    expect(canReturnProductTemplateImageContent('image_128', false)).toBe(false);
    expect(canReturnProductImageContent('image_512', true)).toBe(true);
    expect(canReturnProductImageContent('image_128', true)).toBe(false);
    expect(canReturnProductTagImageContent('image', true)).toBe(true);
    expect(canReturnProductTagImageContent('image', false)).toBe(false);
    expect(canReturnPosCategoryImageContent('image_128')).toBe(true);
    expect(canReturnPosCategoryImageContent('image')).toBe(false);
  });

  test('availability notification and template metadata union', () => {
    expect(
      shouldNotifyProductAvailability({
        mode: 'kiosk',
        accessToken: 'tok',
        hasCurrentSession: true,
      }),
    ).toBe(true);
    expect(
      shouldNotifyProductAvailability({
        mode: 'nothing',
        accessToken: 'tok',
        hasCurrentSession: true,
      }),
    ).toBe(false);
    expect(
      shouldNotifyProductAvailability({
        mode: 'mobile',
        accessToken: false,
        hasCurrentSession: true,
      }),
    ).toBe(false);
    expect(
      isProductTemplateIncludedInSelfOrderDomain({
        selfOrderAvailable: false,
        isDeliveryProductTemplate: true,
      }),
    ).toBe(true);
    expect(
      isProductTemplateIncludedInSelfOrderDomain({
        selfOrderAvailable: false,
        isDeliveryProductTemplate: false,
      }),
    ).toBe(false);
    expect(
      collectSelfOrderProductTemplateIds({
        baseTemplateIds: [1, 2],
        comboProductTemplateIds: [2, 3],
        optionalProductTemplateIds: [4],
        selfOrderAvailableTemplateIds: new Set([3]),
        presetDeliveryProductTemplateIds: [5],
        presetServiceFeeProductTemplateIds: [6],
        tipProductTemplateId: 7,
      }),
    ).toEqual([1, 2, 3, 5, 6, 7]);
  });
});
