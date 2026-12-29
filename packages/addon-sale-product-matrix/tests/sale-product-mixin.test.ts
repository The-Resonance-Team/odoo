import { describe, expect, test } from 'bun:test';

import { PRODUCT_ADD_MODE_FIELD_DEPENDENCY, selectProductConfigurator } from '../index';

// Odoo source: odoo-old/addons/sale_product_matrix/static/src/js/sale_product_mixin.js.
// The addon ships no JavaScript tests, so the cases are derived from the source.

describe('selectProductConfigurator (_openProductConfigurator, :22-28)', () => {
  test('editing a matrix product opens the grid', () => {
    expect(selectProductConfigurator(true, 'matrix')).toBe('grid');
  });

  test('every other case opens the product configurator', () => {
    expect(selectProductConfigurator(true, 'configurator')).toBe('configurator');
    expect(selectProductConfigurator(false, 'matrix')).toBe('configurator');
    expect(selectProductConfigurator(false, 'configurator')).toBe('configurator');
  });

  test('an unset product_add_mode is not matrix', () => {
    expect(selectProductConfigurator(true, null)).toBe('configurator');
    expect(selectProductConfigurator(true, undefined)).toBe('configurator');
  });
});

describe('PRODUCT_ADD_MODE_FIELD_DEPENDENCY (:34-46)', () => {
  test('both widgets depend on the product_add_mode selection', () => {
    expect(PRODUCT_ADD_MODE_FIELD_DEPENDENCY).toEqual({
      name: 'product_add_mode',
      type: 'selection',
    });
  });
});
