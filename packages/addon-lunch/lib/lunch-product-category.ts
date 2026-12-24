// Pure port of lunch.product.category (addons/lunch/models/
// lunch_product_category.py, pinned 67611077d3ee). Images, searches and
// archive actions stay with the caller.

import { planSyncActiveFromRelated, type ProductActiveRow } from './lunch-product';

/** _compute_product_count: read-group rows keyed by category, defaulting to 0. */
export function computeProductCount(values: {
  readonly rows: readonly { readonly categoryId: number; readonly count: number }[];
  readonly categoryIds: readonly number[];
}): ReadonlyMap<number, number> {
  const counts = new Map<number, number>();
  for (const row of values.rows) counts.set(row.categoryId, row.count);
  return new Map(values.categoryIds.map((id) => [id, counts.get(id) ?? 0]));
}

/** _sync_active_products: the products of the categories follow their active flags. */
export function planSyncActiveProducts(products: readonly ProductActiveRow[]): {
  readonly archive: readonly number[];
  readonly unarchive: readonly number[];
} {
  return planSyncActiveFromRelated(products);
}
