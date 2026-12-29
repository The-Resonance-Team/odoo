import { describe, expect, test } from 'bun:test';

import {
  computeSingleProductVariantMode,
  PRODUCT_ADD_MODE_DEFAULT,
  PRODUCT_ADD_MODE_FIELD_STRING,
  PRODUCT_ADD_MODE_HELP,
  PRODUCT_ADD_MODE_SELECTION,
} from '../index';

// Odoo source: odoo-old/addons/sale_product_matrix/models/product_template.py.
// The addon ships no tests/ directory, so the cases are derived from the source.

describe('product_add_mode field (product_template.py:9-15)', () => {
  test('the selection is Configurator then Matrix', () => {
    expect(PRODUCT_ADD_MODE_SELECTION).toEqual([
      ['configurator', 'Configurator'],
      ['matrix', 'Matrix'],
    ]);
  });

  test('the default is configurator', () => {
    expect(PRODUCT_ADD_MODE_DEFAULT).toBe('configurator');
  });

  test('the string and help text are the English source values', () => {
    expect(PRODUCT_ADD_MODE_FIELD_STRING).toBe('Variant Selection');
    expect(PRODUCT_ADD_MODE_HELP).toBe(
      'Configurator: choose attribute values to add the matching product variant to the order.\n' +
        'Matrix: add several variants at once from the grid of attribute values',
    );
  });
});

describe('computeSingleProductVariantMode (get_single_product_variant, :17-23)', () => {
  test('a configurable template reports its product_add_mode', () => {
    expect(
      computeSingleProductVariantMode({
        hasConfigurableAttributes: true,
        productAddMode: 'matrix',
      }),
    ).toBe('matrix');
    expect(
      computeSingleProductVariantMode({
        hasConfigurableAttributes: true,
        productAddMode: 'configurator',
      }),
    ).toBe('configurator');
  });

  test('a non-configurable template always reports configurator', () => {
    expect(
      computeSingleProductVariantMode({
        hasConfigurableAttributes: false,
        productAddMode: 'matrix',
      }),
    ).toBe('configurator');
    expect(
      computeSingleProductVariantMode({
        hasConfigurableAttributes: false,
        productAddMode: 'configurator',
      }),
    ).toBe('configurator');
  });
});
