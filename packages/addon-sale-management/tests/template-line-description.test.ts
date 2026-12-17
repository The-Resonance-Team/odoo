// Odoo 20 source: odoo-old/addons/sale_management/models/
// sale_order_template_line.py (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import type { NoVariantAttributeValue } from '../index';

import {
  computeDefaultDescription,
  computeMultilineVariants,
  computeTemplateLineLabel,
  computeTemplateLineName,
  inverseTemplateLineLabel,
} from '../index';

describe('computeDefaultDescription (_get_default_description, :176-188)', () => {
  test('sale description plus variant description', () => {
    expect(
      computeDefaultDescription({
        productDescriptionSale: 'A desk',
        variantDescription: '\nColor: red',
      }),
    ).toBe('A desk\nColor: red');
  });

  test('one leading newline is removed', () => {
    expect(
      computeDefaultDescription({
        productDescriptionSale: null,
        variantDescription: '\nOnly variant',
      }),
    ).toBe('Only variant');
    expect(
      computeDefaultDescription({ productDescriptionSale: '\n\nTwo', variantDescription: null }),
    ).toBe('\nTwo');
  });
});

describe('computeTemplateLineName (_compute_name, :169-174)', () => {
  test('a product line takes the default description', () => {
    expect(
      computeTemplateLineName({ productId: 1n, currentName: 'old', defaultDescription: 'new' }),
    ).toBe('new');
  });

  test('a productless line keeps its name', () => {
    expect(
      computeTemplateLineName({ productId: null, currentName: 'old', defaultDescription: 'new' }),
    ).toBe('old');
  });
});

function noVariant(overrides: Partial<NoVariantAttributeValue> = {}): NoVariantAttributeValue {
  return {
    id: 1n,
    name: 'Red',
    displayName: 'Color: Red',
    displayType: false,
    attributeLineValueCount: 1,
    attributeId: 10n,
    attributeName: 'Color',
    ...overrides,
  };
}

describe('computeMultilineVariants (_get_sale_order_line_multiline_description_variants, :190-216)', () => {
  test('no custom value and no eligible no-variant value gives an empty string', () => {
    expect(computeMultilineVariants({ noVariantValues: [], customValues: [] })).toBe('');
    expect(computeMultilineVariants({ noVariantValues: [noVariant()], customValues: [] })).toBe('');
  });

  test('a value with several values per attribute line is listed by display name', () => {
    expect(
      computeMultilineVariants({
        noVariantValues: [noVariant({ attributeLineValueCount: 2 })],
        customValues: [],
      }),
    ).toBe('\nColor: Red');
  });

  test('multi values are grouped per attribute with their names', () => {
    expect(
      computeMultilineVariants({
        noVariantValues: [
          noVariant({ id: 1n, displayType: 'multi', name: 'Red' }),
          noVariant({ id: 2n, displayType: 'multi', name: 'Blue' }),
          noVariant({
            id: 3n,
            displayType: 'multi',
            name: 'S',
            attributeId: 11n,
            attributeName: 'Size',
          }),
        ],
        customValues: [],
      }),
    ).toBe('\nColor: Red, Blue\nSize: S');
  });

  test('custom values are appended with their display name', () => {
    expect(
      computeMultilineVariants({
        noVariantValues: [],
        customValues: [{ ptavId: 5n, displayName: 'Size: XL' }],
      }),
    ).toBe('\nSize: XL');
  });

  test('a no-variant value that is also a custom value is listed once', () => {
    expect(
      computeMultilineVariants({
        noVariantValues: [noVariant({ id: 5n, attributeLineValueCount: 2 })],
        customValues: [{ ptavId: 5n, displayName: 'Size: XL' }],
      }),
    ).toBe('\nSize: XL');
  });
});

describe('label (_compute_label :305-318, _inverse_label :320-325)', () => {
  test('a productless line uses the name as label', () => {
    expect(
      computeTemplateLineLabel({ productId: null, name: 'Consulting', productDisplayName: 'X' }),
    ).toBe('Consulting');
  });

  test('a product line without name uses the product display name', () => {
    expect(computeTemplateLineLabel({ productId: 1n, name: '', productDisplayName: 'Desk' })).toBe(
      'Desk',
    );
  });

  test('a name already starting with the product name is kept', () => {
    expect(
      computeTemplateLineLabel({ productId: 1n, name: 'Desk\nRed', productDisplayName: 'Desk' }),
    ).toBe('Desk\nRed');
  });

  test('otherwise the product name is prepended', () => {
    expect(
      computeTemplateLineLabel({ productId: 1n, name: 'Red', productDisplayName: 'Desk' }),
    ).toBe('Desk\nRed');
  });

  test('the inverse strips the product name then one newline', () => {
    expect(
      inverseTemplateLineLabel({ productId: 1n, label: 'Desk\nRed', productDisplayName: 'Desk' }),
    ).toBe('Red');
    expect(
      inverseTemplateLineLabel({
        productId: 1n,
        label: '\nStandalone',
        productDisplayName: 'Desk',
      }),
    ).toBe('Standalone');
    expect(
      inverseTemplateLineLabel({
        productId: null,
        label: 'Consulting',
        productDisplayName: 'Desk',
      }),
    ).toBe('Consulting');
  });
});
