// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_template_attribute_line.py:11-59
// odoo-old/addons/website_sale/models/product_template_attribute_value.py:11-50
import { describe, expect, test } from 'bun:test';

import {
  computeAttributeValueExtraPrice,
  prepareCategoriesForDisplay,
  prepareSingleValueForDisplay,
  splitStandardFromCustomAttributes,
} from '../index';

import type { AttributeFacts, AttributeLineFacts } from '../index';

function line(overrides: Partial<AttributeLineFacts> = {}): AttributeLineFacts {
  return { id: 1, attributeId: 10, valueIds: [100], valueIsCustom: [false], ...overrides };
}

const attributes: AttributeFacts[] = [
  { id: 10, categoryId: 1, sequence: 1 },
  { id: 11, categoryId: 1, sequence: 2 },
  { id: 12, categoryId: false, sequence: 3 },
];

describe('_prepare_single_value_for_display (product_template_attribute_line.py:13-31)', () => {
  test('single-value non-custom lines are grouped by attribute in line order', () => {
    const groups = prepareSingleValueForDisplay([
      line({ id: 1, attributeId: 11 }),
      line({ id: 2, attributeId: 10 }),
      line({ id: 3, attributeId: 11 }),
    ]);
    expect(groups).toEqual([
      { attributeId: 11, lineIds: [1, 3] },
      { attributeId: 10, lineIds: [2] },
    ]);
  });

  test('multi-value and single custom lines are excluded', () => {
    expect(
      prepareSingleValueForDisplay([
        line({ id: 1, valueIds: [1, 2], valueIsCustom: [false, false] }),
        line({ id: 2, valueIds: [3], valueIsCustom: [true] }),
        line({ id: 3 }),
      ]),
    ).toEqual([{ attributeId: 10, lineIds: [3] }]);
  });
});

describe('_prepare_categories_for_display (product_template_attribute_line.py:33-59)', () => {
  test('lines are grouped by category in category order, uncategorized last', () => {
    expect(
      prepareCategoriesForDisplay(
        [
          line({ id: 1, attributeId: 12 }),
          line({ id: 2, attributeId: 11 }),
          line({ id: 3, attributeId: 10 }),
        ],
        attributes,
        [{ id: 1, sequence: 20 }],
      ),
    ).toEqual([
      { categoryId: 1, lineIds: [2, 3] },
      { categoryId: null, lineIds: [1] },
    ]);
  });

  test('single-value custom lines are excluded', () => {
    expect(
      prepareCategoriesForDisplay(
        [line({ id: 1, valueIds: [9], valueIsCustom: [true] }), line({ id: 2 })],
        attributes,
        [{ id: 1, sequence: 1 }],
      ),
    ).toEqual([{ categoryId: 1, lineIds: [2] }]);
  });
});

describe('_split_standard_from_custom_attributes (product_template_attribute_value.py:22-50)', () => {
  test('known identifiers are direct, unknown identified ones are others', () => {
    expect(
      splitStandardFromCustomAttributes([
        { externalIdentifier: 'Color', name: 'Red' },
        { externalIdentifier: 'size', name: 'XL' },
        { externalIdentifier: 'weight', name: '2kg' },
        { externalIdentifier: false, name: 'ignored' },
        { externalIdentifier: 'Material', name: 'Cotton' },
      ]),
    ).toEqual({
      direct: { color: 'Red', size: 'XL', material: 'Cotton' },
      others: { weight: '2kg' },
    });
  });

  test('a later value of the same identifier wins', () => {
    expect(
      splitStandardFromCustomAttributes([
        { externalIdentifier: 'color', name: 'Red' },
        { externalIdentifier: 'color', name: 'Blue' },
      ]).direct,
    ).toEqual({ color: 'Blue' });
  });
});

describe('_get_extra_price (product_template_attribute_value.py:11-20)', () => {
  const base = {
    showPriceExtra: true,
    priceExtra: 10,
    valueCurrencyId: 1,
    templateCurrencyId: 1,
    targetCurrencyId: 1,
    convert: (amount: number) => amount * 2,
    applyTaxes: (amount: number) => amount * 1.1,
  };

  test('a hidden or zero extra costs nothing', () => {
    expect(computeAttributeValueExtraPrice({ ...base, showPriceExtra: false })).toBe(0);
    expect(computeAttributeValueExtraPrice({ ...base, priceExtra: 0 })).toBe(0);
  });

  test('same currency applies taxes only', () => {
    expect(computeAttributeValueExtraPrice(base)).toBeCloseTo(11);
  });

  test('another currency is converted before taxes', () => {
    expect(computeAttributeValueExtraPrice({ ...base, targetCurrencyId: 2 })).toBeCloseTo(22);
  });

  test('the conversion goes from the value currency to the target currency', () => {
    let args: number[] = [];
    computeAttributeValueExtraPrice({
      ...base,
      valueCurrencyId: 5,
      targetCurrencyId: 7,
      convert: (amount, from, to) => {
        args = [amount, from, to];
        return amount;
      },
    });
    expect(args).toEqual([10, 5, 7]);
  });
});
