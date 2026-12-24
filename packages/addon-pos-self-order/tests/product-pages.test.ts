import { describe, expect, test } from 'bun:test';

import {
  applyNumberPopupInput,
  barcodeScanOutcome,
  getCategoryProducts,
  getDraftOrders,
  getOptionalProducts,
  getProductListCategories,
  getProductListSubCategories,
  getTopCategories,
  incrementOptionalProductQty,
  isOptionalProductSelected,
  landingClickMyOrderTarget,
  landingCustomLinkTarget,
  landingShowMyOrderButton,
  languageSwitchPath,
  productCardSelectOutcome,
  productListTotal,
  productPageAddToCartEnabled,
  productPageChangeQuantity,
  productPageGetSelectedAttributesValues,
  productPageHasMissingAttributeValues,
  selectProductListInitCategory,
} from '../pages';
import { landingHidesProductsLink, landingStartPlan } from '../storefront';

describe('product list, landing and product pages', () => {
  test('categories, subcategories and products', () => {
    const categories = [
      { id: 1, sequence: 1, hourAfter: 0, hourUntil: 24, parentId: null },
      { id: 3, sequence: 2, hourAfter: 0, hourUntil: 24, parentId: null },
      { id: 4, sequence: 3, hourAfter: 0, hourUntil: 24, parentId: 3 },
      { id: 5, sequence: 4, hourAfter: 0, hourUntil: 24, parentId: 3 },
    ];
    expect(getTopCategories(categories).map((entry) => entry.id)).toEqual([1, 3]);
    expect(
      selectProductListInitCategory({
        initCategories: true,
        topCategories: [categories[0]!, categories[1]!],
        currentCategory: null,
      })!.id,
    ).toBe(1);
    const available = [4, 5];
    expect(
      getProductListSubCategories({
        isKiosk: true,
        selectedCategory: categories[3],
        categories,
        isCategoryAvailable: (id) => available.includes(id),
      }).map((entry) => entry.id),
    ).toEqual([4, 5]);
    available.splice(available.indexOf(4), 1);
    expect(
      getProductListSubCategories({
        isKiosk: true,
        selectedCategory: categories[1],
        categories,
        isCategoryAvailable: (id) => available.includes(id),
      }).map((entry) => entry.id),
    ).toEqual([5]);
    expect(
      getProductListSubCategories({
        isKiosk: false,
        selectedCategory: categories[1],
        categories,
        isCategoryAvailable: () => true,
      }),
    ).toEqual([]);
    expect(
      getProductListCategories({
        isKiosk: true,
        selectedCategory: categories[1],
        topCategories: [categories[0]!],
      }).map((entry) => entry.id),
    ).toEqual([3]);
    const products = [
      { id: 1, selfOrderAvailable: true, posCategIds: [{ id: 3 }] },
      { id: 2, selfOrderAvailable: false, posCategIds: [{ id: 3 }] },
    ];
    expect(
      getCategoryProducts({
        category: { id: 3 },
        productsByCategIds: { '3': products },
        isProductAvailable: () => true,
      }).map((product) => product.id),
    ).toEqual([1]);
    expect(
      productListTotal({
        orderLineNotSend: { count: 5, priceWithTax: 595, priceWithoutTax: 500 },
        ifaceTaxIncluded: 'total',
      }),
    ).toEqual({ count: 5, price: 595 });
  });

  test('landing page plans', () => {
    expect(
      getDraftOrders([
        { id: 1, accessToken: 'a', state: 'draft' },
        { id: 2, accessToken: null, state: 'draft' },
        { id: 3, accessToken: 'c', state: 'paid' },
      ]).map((order) => order.id),
    ).toEqual([1]);
    expect(landingClickMyOrderTarget(true)).toBe('cart');
    expect(landingClickMyOrderTarget(false)).toBe('orderHistory');
    expect(landingCustomLinkTarget('/pos-self/1/products')).toBe('products');
    expect(landingCustomLinkTarget('https://example.com')).toBe('customLink');
    expect(landingShowMyOrderButton({ ordering: true, orders: [{ accessToken: 'a' }] })).toBe(true);
    expect(landingHidesProductsLink({ hasDraftOrder: true, payAfter: 'each' })).toBe(true);
    expect(
      landingStartPlan({
        hasDraftOrder: true,
        payAfter: 'each',
        usePresets: true,
        hasCurrentPreset: false,
        availablePresetCount: 2,
      }),
    ).toEqual({ navigate: 'none', selectSinglePreset: false });
    expect(
      landingStartPlan({
        hasDraftOrder: false,
        payAfter: 'meal',
        usePresets: true,
        hasCurrentPreset: false,
        availablePresetCount: 1,
      }),
    ).toEqual({ navigate: 'product_list', selectSinglePreset: true });
    expect(
      landingStartPlan({
        hasDraftOrder: false,
        payAfter: 'meal',
        usePresets: true,
        hasCurrentPreset: false,
        availablePresetCount: 2,
      }),
    ).toEqual({ navigate: 'location', selectSinglePreset: false });
    expect(
      landingStartPlan({
        hasDraftOrder: false,
        payAfter: 'meal',
        usePresets: false,
        hasCurrentPreset: false,
        availablePresetCount: 0,
      }),
    ).toEqual({ navigate: 'product_list', selectSinglePreset: false });
  });

  test('product card and product page decisions', () => {
    const product = {
      selfOrderAvailable: true,
      isCombo: () => false,
      isConfigurableForSelfOrder: false,
      posOptionalProductIds: [],
    };
    const base = {
      product,
      hasCustomSelectHandler: false,
      isProductAvailable: true,
      isProductSnoozed: false,
      ordering: true,
    };
    expect(productCardSelectOutcome({ ...base, hasCustomSelectHandler: true })).toEqual({
      action: 'custom_handler',
    });
    expect(
      productCardSelectOutcome({ ...base, product: { ...product, selfOrderAvailable: false } }),
    ).toEqual({ action: 'none' });
    expect(
      productCardSelectOutcome({
        ...base,
        product: { ...product, isCombo: () => true },
        comboShow: true,
      }),
    ).toEqual({ action: 'combo_selection' });
    expect(
      productCardSelectOutcome({
        ...base,
        product: { ...product, isCombo: () => true },
        comboShow: false,
      }),
    ).toEqual({ action: 'add_combo_to_cart' });
    expect(
      productCardSelectOutcome({
        ...base,
        product: {
          ...product,
          posOptionalProductIds: [1],
        },
      }),
    ).toEqual({ action: 'navigate_optional' });
    expect(productCardSelectOutcome({ ...base, ordering: false })).toEqual({ action: 'none' });
    expect(
      getOptionalProducts(
        [
          { id: 1, selfOrderAvailable: true },
          { id: 2, selfOrderAvailable: false },
        ],
        () => true,
      ).map((entry) => entry.id),
    ).toEqual([1]);
    expect(isOptionalProductSelected({ 1: 0, 2: 1 })).toBe(true);
    expect(incrementOptionalProductQty({ 1: 2 }, 1)).toEqual({
      qtyById: { '1': 3 },
      newQty: 3,
    });
    expect(productPageChangeQuantity(1, false)).toBe(1);
    expect(productPageChangeQuantity(1, true)).toBe(2);
    expect(productPageChangeQuantity(2, false)).toBe(1);
    expect(
      productPageHasMissingAttributeValues({ hasSelection: false, missingAttribute: null }),
    ).toBe(true);
    expect(
      productPageHasMissingAttributeValues({ hasSelection: true, missingAttribute: null }),
    ).toBe(false);
    expect(
      productPageAddToCartEnabled({
        isProductAvailable: true,
        hasMissingAttributeValues: false,
        isArchivedCombination: false,
      }),
    ).toBe(true);
    expect(
      productPageAddToCartEnabled({
        isProductAvailable: true,
        hasMissingAttributeValues: false,
        isArchivedCombination: true,
      }),
    ).toBe(false);
    expect(
      productPageGetSelectedAttributesValues({
        getAllSelectedAttributeValuesIds: () => [201, 202],
      }),
    ).toEqual([201, 202]);
    expect(productPageGetSelectedAttributesValues(null)).toEqual([]);
  });

  test('number popup, language switch and barcode', () => {
    expect(applyNumberPopupInput({ buffer: '5', isInitial: true }, 1, ',')).toEqual({
      buffer: '1',
      isInitial: false,
    });
    expect(applyNumberPopupInput({ buffer: '12', isInitial: false }, 'Backspace', ',')).toEqual({
      buffer: '1',
      isInitial: false,
    });
    expect(applyNumberPopupInput({ buffer: '1', isInitial: false }, ',', ',')).toEqual({
      buffer: '1.',
      isInitial: false,
    });
    expect(applyNumberPopupInput({ buffer: '1.', isInitial: false }, ',', ',')).toEqual({
      buffer: '1.',
      isInitial: false,
    });
    expect(languageSwitchPath('/fr_FR/pos-self/1', 'fr_FR')).toBe('/pos-self/1');
    expect(languageSwitchPath('/fr/pos-self/1', 'fr_FR')).toBe('/pos-self/1');
    expect(languageSwitchPath('/pos-self/1', 'fr_FR')).toBeNull();
    expect(barcodeScanOutcome({ ordering: false, productFound: true })).toEqual({
      action: 'denied',
      message: "We're currently closed",
    });
    expect(barcodeScanOutcome({ ordering: true, productFound: false })).toEqual({
      action: 'not_found',
      message: 'Product not found',
    });
    expect(
      barcodeScanOutcome({ ordering: true, productFound: true, productSelfOrderAvailable: false }),
    ).toEqual({ action: 'unavailable', message: 'Product is not available' });
    expect(
      barcodeScanOutcome({ ordering: true, productFound: true, productSelfOrderAvailable: true }),
    ).toEqual({ action: 'open' });
  });
});
