import { describe, expect, test } from 'bun:test';

import {
  AttributeSelectionHelper,
  formatExtraPrice,
  getAvailableAttributeValues,
  getCustomSelectedValue,
  shouldShowPriceExtra,
} from '../storefront';
import type { SelectionAttribute, SelectionValue } from '../storefront';

const values: SelectionValue[] = [
  { id: 1, name: 'Small', priceExtra: 0 },
  { id: 2, name: 'Large', priceExtra: 2 },
  { id: 3, name: 'Custom', isCustom: true, priceExtra: 1 },
];
const sizeLine: SelectionAttribute = {
  id: 10,
  displayType: 'radio',
  createVariant: 'no_variant',
  productTemplateValueIds: values,
};
const colorLine: SelectionAttribute = {
  id: 11,
  displayType: 'multi',
  createVariant: 'no_variant',
  productTemplateValueIds: [values[1]!, values[2]!],
};

describe('AttributeSelectionHelper', () => {
  // Sources: attribute_selection_helper.js, attribute_selection.js and product_page.test.js.
  test('single selection replaces and multi selection accumulates', () => {
    const helper = new AttributeSelectionHelper(null, [sizeLine, colorLine]);
    const calls: boolean[] = [];
    helper.selectAttribute(sizeLine, values[0]!, (single) => calls.push(single));
    helper.selectAttribute(sizeLine, values[1]!, (single) => calls.push(single));
    expect(helper.getSelectedValues(sizeLine)).toEqual(new Set([2]));
    expect(helper.getSelectedValue(sizeLine)).toBe(2);
    expect(calls).toEqual([true, true]);
    helper.selectAttribute(colorLine, values[1]!);
    helper.selectAttribute(colorLine, values[2]!);
    expect(helper.getAllSelectedAttributeValuesIds()).toEqual([2, 2, 3]);
    helper.selectAttribute(colorLine, values[1]!);
    expect(helper.getSelectedValues(colorLine)).toEqual(new Set([3]));
  });

  test('missing values ignore multi and unavailable attribute lines', () => {
    const helper = new AttributeSelectionHelper(null, [sizeLine]);
    expect(helper.getMissingAttributeValue([colorLine])).toBeUndefined();
    expect(helper.getMissingAttributeValue([colorLine, sizeLine])).toBe(sizeLine);
    const restricted = new AttributeSelectionHelper(null, [colorLine]);
    expect(restricted.getMissingAttributeValue([sizeLine])).toBeUndefined();
    helper.selectAttribute(sizeLine, values[0]!);
    expect(helper.getMissingAttributeValue([sizeLine])).toBeUndefined();
    expect(helper.getSelectedAttributeValues(sizeLine).map((value) => value.id)).toEqual([1]);
  });

  test('custom values are stored only for non-multi custom values', () => {
    const helper = new AttributeSelectionHelper(null, [sizeLine, colorLine]);
    expect(helper.getCustomValue(colorLine, values[2]!)).toBeNull();
    expect(helper.getCustomValue(sizeLine, values[1]!)).toBeNull();
    const custom = helper.getCustomValue(sizeLine, values[2]!)!;
    expect(custom).toEqual({
      custom_product_template_attribute_value_id: 3,
      custom_value: '',
    });
    custom.custom_value = 'Embroidery';
    expect(helper.getAllCustomValues()).toEqual({ '3': custom });
    helper.selectAttribute(sizeLine, values[2]!);
    expect(helper.getCustomValue(sizeLine, values[2]!)).toBe(custom);
    expect(helper.getCustomValue(sizeLine, values[1]!)).toBeNull();
  });

  test('available values, custom selected value and extra price formatting', () => {
    expect(
      getAvailableAttributeValues(sizeLine, { isKiosk: true, isCombo: false }).map((v) => v.id),
    ).toEqual([1, 2]);
    expect(
      getAvailableAttributeValues(sizeLine, { isKiosk: false, isCombo: false }).map((v) => v.id),
    ).toEqual([1, 2, 3]);
    expect(
      getAvailableAttributeValues(sizeLine, { isKiosk: false, isCombo: true }).map((v) => v.id),
    ).toEqual([1, 2, 3]);
    const alwaysLine = { ...sizeLine, createVariant: 'always' };
    expect(getAvailableAttributeValues(alwaysLine, { isKiosk: false, isCombo: true })).toEqual([]);
    const helper = new AttributeSelectionHelper(null, [sizeLine]);
    helper.selectAttribute(sizeLine, values[2]!);
    expect(
      getCustomSelectedValue(sizeLine, helper, (id) => values.find((value) => value.id === id)),
    ).toEqual(values[2]);
    expect(
      getCustomSelectedValue(colorLine, helper, (id) => values.find((value) => value.id === id)),
    ).toBeNull();
    expect(shouldShowPriceExtra(0, (value) => value === 0)).toBe(false);
    expect(shouldShowPriceExtra(2, (value) => value === 0)).toBe(true);
    expect(formatExtraPrice(2, (amount) => `$${amount}`)).toBe('+ $2');
    expect(formatExtraPrice(-1.5, (amount) => `$${amount}`)).toBe('- $1.5');
  });
});
