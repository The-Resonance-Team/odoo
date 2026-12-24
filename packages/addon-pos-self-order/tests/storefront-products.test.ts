import { describe, expect, test } from 'bun:test';

import {
  comboItemHasAttribute,
  formatProductName,
  getAttributeValues,
  getAttributeValuesExtraPrice,
  getBestMatchingVariant,
  getComboBasePriceForItem,
  getComboChoices,
  getComboExtraPriceForItem,
  getComboExtraQtyForItem,
  getProductVariantByAttributes,
  isConfigurableForSelfOrder,
  showComboSelectionPage,
} from '../storefront';

describe('variants, products and combos', () => {
  const products = [
    {
      id: 1,
      productTemplateId: 100,
      productTemplateVariantValueIds: [{ id: 10 }],
    },
    {
      id: 2,
      productTemplateId: 100,
      productTemplateVariantValueIds: [{ id: 11 }],
    },
    { id: 3, productTemplateId: 100, productTemplateVariantValueIds: [] },
  ];
  const template = {
    id: 100,
    attributeLines: [
      {
        id: 1,
        createVariant: 'always',
        displayType: 'radio',
        productTemplateValueIds: [{ id: 10 }, { id: 11 }],
      },
    ],
    productVariantIds: products,
    isConfigurable: true,
  };
  test('variant matching follows selected attribute ids and single-combination fallback', () => {
    expect(getProductVariantByAttributes(products, template, [10])!.id).toBe(1);
    expect(getProductVariantByAttributes(products, template, ['10'])!.id).toBe(1);
    expect(getProductVariantByAttributes(products, template, [11])!.id).toBe(2);
    expect(getBestMatchingVariant(products, template, [10])!.id).toBe(1);
    const single = {
      ...template,
      attributeLines: [{ ...template.attributeLines[0]!, productTemplateValueIds: [{ id: 10 }] }],
    };
    expect(getBestMatchingVariant(products, single, [])!.id).toBe(1);
    const multiple = {
      ...template,
      attributeLines: [
        { ...template.attributeLines[0]!, productTemplateValueIds: [{ id: 10 }, { id: 11 }] },
      ],
    };
    expect(getBestMatchingVariant(products, multiple, [])).toBeUndefined();
  });

  test('configurable for self order in mobile and kiosk modes', () => {
    const singleCustom = {
      isConfigurable: true,
      attributeLines: [
        {
          attribute: { displayType: 'radio' },
          productTemplateValueIds: [{ id: 1, isCustom: true }],
        },
      ],
    };
    expect(isConfigurableForSelfOrder(singleCustom, 'mobile')).toBe(true);
    expect(isConfigurableForSelfOrder(singleCustom, 'kiosk')).toBe(false);
    const singleMulti = {
      attributeLines: [
        {
          attribute: { displayType: 'multi' },
          productTemplateValueIds: [{ id: 1, isCustom: false }],
        },
      ],
    };
    expect(isConfigurableForSelfOrder(singleMulti, 'kiosk')).toBe(true);
    expect(isConfigurableForSelfOrder(singleMulti, 'mobile')).toBe(false);
  });

  test('combo selection page decides between direct add and selection', () => {
    const twoChoices = { id: 2, qtyMax: 1, comboItemIds: [{ id: 3 }, { id: 4 }] };
    expect(showComboSelectionPage({ comboIds: [twoChoices] })).toEqual({
      show: true,
      selectedCombos: [],
    });
    const single = {
      id: 2,
      qtyMax: 1,
      comboItemIds: [{ id: 4, productId: { isConfigurableForSelfOrder: false } }],
    };
    const result = showComboSelectionPage({ comboIds: [single] });
    expect(result.show).toBe(false);
    expect(result.selectedCombos).toHaveLength(1);
    expect(result.selectedCombos[0]).toEqual({
      combo_item_id: single.comboItemIds[0],
      qty: 1,
      configuration: {
        attribute_custom_values: [],
        attribute_value_ids: [],
        price_extra: 0,
      },
    });
    expect(showComboSelectionPage({ comboIds: [{ ...single, qtyMax: 3 }] }).show).toBe(true);
    expect(
      showComboSelectionPage({
        comboIds: [
          {
            ...single,
            comboItemIds: [{ id: 4, productId: { isConfigurableForSelfOrder: true } }],
          },
        ],
      }).show,
    ).toBe(true);
  });

  test('attribute values, extra prices and product name', () => {
    const ptav = [
      { id: 1, priceExtra: 2, attribute: { createVariant: 'always' } },
      { id: 2, priceExtra: 3, attribute: { createVariant: 'no_variant' } },
    ];
    const selected = getAttributeValues({ line: 1, other: { 2: true } }, (id) =>
      ptav.find((entry) => entry.id === id)!,
    );
    expect(selected.map((entry) => entry.id)).toEqual([1, 2]);
    expect(getAttributeValuesExtraPrice(selected)).toBe(3);
    expect(
      formatProductName({
        name: 'Desk',
        productTemplateAttributeValueIds: [{ name: 'Size: M' }, { name: 'Color: Red' }],
      }),
    ).toBe('Desk (Size: M,Color: Red)');
    expect(formatProductName({ name: 'Desk' })).toBe('Desk');
  });

  test('combo choices, attributes and extra pricing', () => {
    const combo = (
      id: number,
      qtyMax: number,
      comboProducts: { attrs: unknown[]; isCombo?: boolean }[],
    ) => ({
      id,
      qtyMax,
      qtyFree: 1,
      comboItemIds: comboProducts.map((product, index) => ({
        id: index + 1,
        productId: {
          attributeLines: product.attrs,
          isCombo: () => Boolean(product.isCombo),
        },
      })),
    });
    const choices = getComboChoices([
      combo(1, 2, []),
      combo(2, 1, [{ attrs: [] }, { attrs: [] }]),
      combo(3, 1, [{ attrs: [{}] }]),
      combo(4, 1, [{ attrs: [{}], isCombo: true }]),
      combo(5, 1, [{ attrs: [] }]),
    ]);
    expect(choices.map((entry) => entry.id)).toEqual([1, 2, 3]);
    expect(
      comboItemHasAttribute(
        {
          attributeLines: [
            {
              createVariant: 'no_variant',
              productTemplateValueIds: [{ isCustom: true }],
            },
          ],
        },
        false,
      ),
    ).toBe(true);
    expect(
      comboItemHasAttribute(
        {
          attributeLines: [
            {
              createVariant: 'no_variant',
              productTemplateValueIds: [{ isCustom: true }],
            },
          ],
        },
        true,
      ),
    ).toBe(false);
    const choice = { qtyFree: 2 };
    const state = { selectedItemsOrder: [1, 1, 2, 1], selectedItems: { '1': { qty: 3 } } };
    expect(getComboExtraQtyForItem(1, choice, state)).toBe(1);
    expect(getComboExtraQtyForItem(2, choice, state)).toBe(1);
    expect(getComboExtraQtyForItem(3, choice, state)).toBe(0);
    expect(getComboExtraQtyForItem(1, { qtyFree: 0 }, state, true)).toBe(3);
    const selection = [
      {
        combo_item_id: { id: 9, combo_id: { base_price: 5 } },
        configuration: { attribute_value_ids: [7] },
      },
    ];
    expect(
      getComboBasePriceForItem({ id: 9, extraPrice: 1 }, selection, (id) =>
        id === 7 ? 2 : undefined,
      ),
    ).toEqual({ pricePerExtra: 5, pricePerUnit: 3 });
    expect(getComboBasePriceForItem({ id: 8 }, selection, () => 2)).toEqual({
      pricePerExtra: 0,
      pricePerUnit: 0,
    });
    expect(
      getComboExtraPriceForItem(
        { id: 9, extraPrice: 1, comboQtyFree: 1 },
        { qtyFree: 1 },
        { selectedItemsOrder: [9, 9], selectedItems: { '9': { qty: 2 } } },
        selection,
        () => 2,
      ),
    ).toBe(11);
  });
});
