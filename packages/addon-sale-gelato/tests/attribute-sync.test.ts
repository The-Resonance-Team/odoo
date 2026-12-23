import { describe, expect, test } from 'bun:test';

import { syncGelatoTemplateAttributes } from '../index';

import type {
  GelatoAttributeState,
  GelatoAttributeValue,
  GelatoExistingVariant,
  GelatoTemplateInfo,
} from '../index';

// Odoo source: odoo-old/addons/sale_gelato/models/product_template.py:96-171 and
// tests/test_product_template.py.

const emptyState: GelatoAttributeState = { attributes: [], values: [], attributeLines: [] };

const oneVariant: GelatoTemplateInfo = {
  variants: [
    {
      productUid: 'm_orange_tshirt_uid',
      variantOptions: [
        { name: 'Size', value: 'M' },
        { name: 'Color', value: 'Orange' },
      ],
    },
  ],
};

const twoVariants: GelatoTemplateInfo = {
  variants: [
    ...oneVariant.variants,
    {
      productUid: 'l_orange_tshirt_uid',
      variantOptions: [
        { name: 'Size', value: 'L' },
        { name: 'Color', value: 'Orange' },
      ],
    },
  ],
};

const threeVariants: GelatoTemplateInfo = {
  variants: [
    ...twoVariants.variants,
    {
      productUid: 'l_white_tshirt_uid',
      variantOptions: [
        { name: 'Size', value: 'L' },
        { name: 'Color', value: 'Red' },
      ],
    },
  ],
};

const attributeNames = (state: GelatoAttributeState): string[] =>
  state.attributes.map((attribute) => attribute.name);
const lineAttributeNames = (state: GelatoAttributeState): string[] =>
  state.attributeLines.map(
    (line) => state.attributes.find((attribute) => attribute.id === line.attributeId)?.name ?? '',
  );
const lineValueNames = (state: GelatoAttributeState): string[] =>
  state.attributeLines.flatMap((line) =>
    line.valueIds.map((id) => state.values.find((value) => value.id === id)?.name ?? ''),
  );

describe('syncGelatoTemplateAttributes', () => {
  test('a single variant sets the product UID on the template (test_creating_attributes_sets_product_uid_on_template)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: oneVariant, state: emptyState });
    expect(result.templateProductUid).toBe('m_orange_tshirt_uid');
    expect(result.createdAttributeIds).toEqual([]);
    expect(result.state).toEqual(emptyState);
  });

  test('two variants create Size and Color (test_synchronizing_template_creates_missing_attributes)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: twoVariants, state: emptyState });
    expect(attributeNames(result.state)).toEqual(['Size', 'Color']);
    expect(result.createdAttributeIds).toHaveLength(2);
  });

  test('the created attributes are assigned to the template (test_synchronizing_template_assigns_new_attributes)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: twoVariants, state: emptyState });
    expect(lineAttributeNames(result.state)).toEqual(['Size', 'Color']);
    expect(result.createdAttributeLineIds).toHaveLength(2);
  });

  test('an existing attribute is reused (test_synchronizing_template_assigns_existing_attributes)', () => {
    const result = syncGelatoTemplateAttributes({
      templateInfo: twoVariants,
      state: {
        ...emptyState,
        attributes: [{ id: 5, name: 'Color', createVariant: 'always' }],
      },
    });
    expect(result.state.attributeLines[0].attributeId).toBe(5);
    expect(result.createdAttributeIds).toHaveLength(1);
  });

  test('an attribute with another creation policy is not reused', () => {
    const result = syncGelatoTemplateAttributes({
      templateInfo: twoVariants,
      state: {
        ...emptyState,
        attributes: [{ id: 5, name: 'Color', createVariant: 'dynamic' }],
      },
    });
    expect(result.createdAttributeIds).toHaveLength(2);
    expect(attributeNames(result.state)).toEqual(['Color', 'Size', 'Color']);
  });

  test('missing values are created (test_synchronizing_template_creates_missing_attribute_values)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: threeVariants, state: emptyState });
    expect(
      result.createdValueIds.map(
        (id) => result.state.values.find((value) => value.id === id)?.name,
      ),
    ).toEqual(['M', 'Orange', 'L', 'Red']);
  });

  test('the values are assigned to their lines (test_synchronizing_template_assigns_new_attribute_values)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: threeVariants, state: emptyState });
    expect(lineValueNames(result.state)).toEqual(['M', 'L', 'Orange', 'Red']);
  });

  test('an existing value is reused (test_synchronizing_template_assigns_existing_attribute_values)', () => {
    const orange: GelatoAttributeValue = { id: 9, name: 'Orange', attributeId: 5 };
    const result = syncGelatoTemplateAttributes({
      templateInfo: twoVariants,
      state: {
        ...emptyState,
        attributes: [{ id: 5, name: 'Color', createVariant: 'always' }],
        values: [orange],
      },
    });
    const colorLine = result.state.attributeLines.find((line) => line.attributeId === 5);
    expect(colorLine?.valueIds).toEqual([9]);
    expect(result.createdValueIds).toHaveLength(2);
  });

  test('the variants get their product UIDs (test_creating_attributes_sets_product_uids_on_variants)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: twoVariants, state: emptyState });
    expect(result.variantUids.map((variant) => variant.productUid)).toEqual([
      'm_orange_tshirt_uid',
      'l_orange_tshirt_uid',
    ]);
    expect(result.variantUids.every((variant) => variant.matched)).toBe(true);
  });

  test('the incompatible variants are unlinked (test_synchronizing_template_creates_product_variants)', () => {
    const result = syncGelatoTemplateAttributes({ templateInfo: threeVariants, state: emptyState });
    expect(result.keptVariantCombinations).toHaveLength(3);
    expect(result.removedVariantCombinations).toHaveLength(1);
  });

  test('values that Gelato dropped are removed from every line (product_template.py:162-166)', () => {
    const result = syncGelatoTemplateAttributes({
      templateInfo: twoVariants,
      state: {
        attributes: [{ id: 1, name: 'Size', createVariant: 'always' }],
        values: [
          { id: 10, name: 'M', attributeId: 1 },
          { id: 11, name: 'XL', attributeId: 1 },
        ],
        attributeLines: [{ id: 20, attributeId: 1, valueIds: [10, 11] }],
      },
    });
    expect(result.removedValueIds).toEqual([11]);
    expect(
      result.state.attributeLines[0].valueIds.map(
        (id) => result.state.values.find((value) => value.id === id)?.name,
      ),
    ).toEqual(['M', 'L']);
  });

  test('a variant with an existing UID survives the unlink (product_template.py:168-171)', () => {
    const state: GelatoAttributeState = {
      attributes: [
        { id: 1, name: 'Size', createVariant: 'always' },
        { id: 2, name: 'Color', createVariant: 'always' },
      ],
      values: [
        { id: 10, name: 'M', attributeId: 1 },
        { id: 11, name: 'L', attributeId: 1 },
        { id: 20, name: 'Orange', attributeId: 2 },
        { id: 21, name: 'Red', attributeId: 2 },
      ],
      attributeLines: [
        { id: 30, attributeId: 1, valueIds: [10, 11] },
        { id: 31, attributeId: 2, valueIds: [20, 21] },
      ],
    };
    const templateInfo: GelatoTemplateInfo = {
      variants: [
        {
          productUid: 'a',
          variantOptions: [
            { name: 'Size', value: 'M' },
            { name: 'Color', value: 'Orange' },
          ],
        },
        {
          productUid: 'b',
          variantOptions: [
            { name: 'Size', value: 'L' },
            { name: 'Color', value: 'Orange' },
          ],
        },
        {
          productUid: 'c',
          variantOptions: [
            { name: 'Size', value: 'M' },
            { name: 'Color', value: 'Red' },
          ],
        },
      ],
    };
    const withoutUid = syncGelatoTemplateAttributes({ templateInfo, state });
    expect(withoutUid.keptVariantCombinations).toHaveLength(3);
    expect(withoutUid.removedVariantCombinations).toHaveLength(1);

    const existingVariants: GelatoExistingVariant[] = [{ valueIds: [11, 21], productUid: 'old' }];
    const withUid = syncGelatoTemplateAttributes({ templateInfo, state, existingVariants });
    expect(withUid.keptVariantCombinations).toHaveLength(4);
    expect(withUid.removedVariantCombinations).toHaveLength(0);
  });
});
