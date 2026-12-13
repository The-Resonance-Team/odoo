// Pure ports of Odoo 20 product.category valuation behavior.
// Source: odoo-old/addons/stock_account/models/product.py
//   ProductCategory._compute_anglo_saxon_accounting :773-776
//   ProductCategory.write                          :777-796
// Odoo 20 ships no product_category.py in stock_account: the model is extended
// from product.py.
//
// The functions take plain values: no recordset, ORM cache, database or
// access.

import type { CostMethod } from './types';

/**
 * _compute_anglo_saxon_accounting (product.py:773-776): the category flag
 * mirrors the current company's Anglo-Saxon setting.
 */
export function computeAngloSaxonAccounting(companyAngloSaxon: boolean): boolean {
  return companyAngloSaxon;
}

export interface CategoryProduct {
  readonly productId: bigint;
  readonly categoryId: bigint;
}

export interface CostMethodChangeInput {
  /** The categories whose property_cost_method actually changed. */
  readonly changedCategoryIds: readonly bigint[];
  readonly products: readonly CategoryProduct[];
}

/**
 * ProductCategory.write (product.py:777-796): when the cost method changes,
 * every product of the changed categories is revalued and its standard price
 * recomputed.
 */
export function selectProductsForCostMethodChange(input: CostMethodChangeInput): readonly bigint[] {
  const changed = new Set(input.changedCategoryIds);
  return input.products
    .filter((product) => changed.has(product.categoryId))
    .map((product) => product.productId);
}

export interface LotValuatedProduct {
  readonly productId: bigint;
  readonly lotValuated: boolean;
}

/**
 * ProductCategory.write (product.py:777-796): after the revaluation, the
 * lots of the lot-valuated products among the updated ones also get their
 * standard price recomputed.
 */
export function selectLotValuatedProducts(
  products: readonly LotValuatedProduct[],
): readonly bigint[] {
  return products.filter((product) => product.lotValuated).map((product) => product.productId);
}

export interface CostMethodWriteProduct {
  readonly productId: bigint;
  readonly costMethod: CostMethod;
}

/**
 * ProductTemplate.write (product.py:36-58): when a product's category is
 * written, its variants are revalued only if their cost method differs from
 * the new category's (or the company's when the category is empty).
 */
export function selectProductsForTemplateCategoryChange(input: {
  readonly newCostMethod: CostMethod;
  readonly products: readonly CostMethodWriteProduct[];
}): readonly bigint[] {
  return input.products
    .filter((product) => product.costMethod !== input.newCostMethod)
    .map((product) => product.productId);
}
