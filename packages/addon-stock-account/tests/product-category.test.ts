import { describe, expect, test } from 'bun:test';

import {
  computeAngloSaxonAccounting,
  selectLotValuatedProducts,
  selectProductsForCostMethodChange,
  selectProductsForTemplateCategoryChange,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/product.py.

describe('computeAngloSaxonAccounting (product.py:773-776)', () => {
  test('the category flag mirrors the company setting', () => {
    expect(computeAngloSaxonAccounting(true)).toBe(true);
    expect(computeAngloSaxonAccounting(false)).toBe(false);
  });
});

describe('selectProductsForCostMethodChange (product.py:777-790)', () => {
  test('every product of a changed category is revalued', () => {
    // test_change_cost_method_1 (test_stockvaluation.py:1782-1812): changing
    // the category method revalues its products.
    expect(
      selectProductsForCostMethodChange({
        changedCategoryIds: [2n],
        products: [
          { productId: 1n, categoryId: 1n },
          { productId: 2n, categoryId: 2n },
          { productId: 3n, categoryId: 2n },
        ],
      }),
    ).toEqual([2n, 3n]);
  });

  test('no changed category selects nothing', () => {
    expect(
      selectProductsForCostMethodChange({
        changedCategoryIds: [],
        products: [{ productId: 1n, categoryId: 1n }],
      }),
    ).toEqual([]);
  });
});

describe('selectLotValuatedProducts (product.py:777-790)', () => {
  test('only lot-valuated updated products get their lots repriced', () => {
    expect(
      selectLotValuatedProducts([
        { productId: 1n, lotValuated: false },
        { productId: 2n, lotValuated: true },
      ]),
    ).toEqual([2n]);
  });
});

describe('selectProductsForTemplateCategoryChange (product.py:36-80)', () => {
  test('only variants whose cost method differs are revalued', () => {
    expect(
      selectProductsForTemplateCategoryChange({
        newCostMethod: 'average',
        products: [
          { productId: 1n, costMethod: 'fifo' },
          { productId: 2n, costMethod: 'average' },
          { productId: 3n, costMethod: 'standard' },
        ],
      }),
    ).toEqual([1n, 3n]);
  });

  test('an unchanged cost method selects nothing', () => {
    expect(
      selectProductsForTemplateCategoryChange({
        newCostMethod: 'fifo',
        products: [{ productId: 1n, costMethod: 'fifo' }],
      }),
    ).toEqual([]);
  });
});
