// Odoo 20 source: odoo-old/addons/sale_management/models/sale_order_line.py.
// Odoo cases: addons/sale_management/tests/test_sale_order.py
// test_optional_section_discount_line_not_editable_on_portal and
// test_save_as_template_keeps_productless_price_currency.
import { describe, expect, test } from 'bun:test';

import type { CanBeSavedAsTemplateInput, TemplateLineValuesInput } from '../index';

import {
  canBeEditedOnPortal,
  canBeSavedAsTemplate,
  isLineOptional,
  prepareTemplateLineValues,
} from '../index';

describe('canBeSavedAsTemplate (_can_be_saved_as_template, :122-125)', () => {
  test('a display line is always saved', () => {
    expect(
      canBeSavedAsTemplate({
        displayType: 'line_section',
        isProductLine: false,
        productType: 'consu',
        hasComboItemId: false,
      }),
    ).toBe(true);
  });

  test('a product line is saved unless it is a combo or a combo item', () => {
    const base: CanBeSavedAsTemplateInput = {
      displayType: false,
      isProductLine: true,
      productType: 'consu',
      hasComboItemId: false,
    };
    expect(canBeSavedAsTemplate(base)).toBe(true);
    expect(canBeSavedAsTemplate({ ...base, productType: 'combo' })).toBe(false);
    expect(canBeSavedAsTemplate({ ...base, hasComboItemId: true })).toBe(false);
  });

  test('a non-product line is not saved', () => {
    expect(
      canBeSavedAsTemplate({
        displayType: false,
        isProductLine: false,
        productType: 'consu',
        hasComboItemId: false,
      }),
    ).toBe(false);
  });
});

describe('isLineOptional (_is_line_optional, :127-137)', () => {
  test('under an optional section', () => {
    expect(
      isLineOptional({
        hasParent: true,
        parentIsOptional: true,
        parentDisplayType: 'line_section',
        grandparentIsOptional: false,
      }),
    ).toBe(true);
  });

  test('under a subsection of an optional section', () => {
    expect(
      isLineOptional({
        hasParent: true,
        parentIsOptional: false,
        parentDisplayType: 'line_subsection',
        grandparentIsOptional: true,
      }),
    ).toBe(true);
  });

  test('a subsection of a non-optional section is not optional', () => {
    expect(
      isLineOptional({
        hasParent: true,
        parentIsOptional: false,
        parentDisplayType: 'line_subsection',
        grandparentIsOptional: false,
      }),
    ).toBe(false);
  });

  test('a line without parent is not optional', () => {
    expect(
      isLineOptional({
        hasParent: false,
        parentIsOptional: true,
        parentDisplayType: 'line_section',
        grandparentIsOptional: true,
      }),
    ).toBe(false);
  });
});

describe('canBeEditedOnPortal (_can_be_edited_on_portal, :139-140)', () => {
  test('both the base decision and the optional line are needed (test_optional_section_discount_line_not_editable_on_portal)', () => {
    expect(canBeEditedOnPortal(true, true)).toBe(true);
    expect(canBeEditedOnPortal(true, false)).toBe(false);
    expect(canBeEditedOnPortal(false, true)).toBe(false);
  });
});

describe('prepareTemplateLineValues (_prepare_template_line_values, :142-185)', () => {
  const base: TemplateLineValuesInput = {
    sequence: 10,
    name: 'Line',
    productId: 1n,
    productUomQty: 2,
    productUomId: 3n,
    displayType: false,
    isOptional: false,
    collapseComposition: true,
    collapsePrices: false,
    sectionQty: null,
    sectionUomId: null,
    noVariantAttributeValueIds: [4n],
    customAttributeValues: [{ ptavId: 5n, customValue: 'engraved' }],
    taxIds: [] as (number | string)[],
    discount: 10,
    priceUnit: 50,
  };

  test('a product line copies its values and attribute commands', () => {
    expect(prepareTemplateLineValues(base)).toEqual({
      sequence: 10,
      name: 'Line',
      product_id: 1n,
      product_uom_qty: 2,
      product_uom_id: 3n,
      display_type: false,
      is_optional: false,
      collapse_composition: true,
      collapse_prices: false,
      section_qty: null,
      section_uom_id: null,
      product_no_variant_attribute_value_ids: [[6, 0, [4n]]],
      product_custom_attribute_value_ids: [
        [0, 0, { custom_product_template_attribute_value_id: 5n, custom_value: 'engraved' }],
      ],
    });
  });

  test('a productless line also copies taxes, discount and price (test_save_as_template_keeps_productless_price_currency)', () => {
    expect(
      prepareTemplateLineValues({
        ...base,
        productId: null,
        taxIds: [7],
        discount: 10,
        priceUnit: 50,
      }),
    ).toEqual({
      sequence: 10,
      name: 'Line',
      product_id: null,
      product_uom_qty: 2,
      product_uom_id: 3n,
      display_type: false,
      is_optional: false,
      collapse_composition: true,
      collapse_prices: false,
      section_qty: null,
      section_uom_id: null,
      product_no_variant_attribute_value_ids: [[6, 0, [4n]]],
      product_custom_attribute_value_ids: [
        [0, 0, { custom_product_template_attribute_value_id: 5n, custom_value: 'engraved' }],
      ],
      tax_ids: [[6, 0, [7]]],
      discount: 10,
      price_unit: 50,
    });
  });
});
