// Pure port of lunch.product computes and checks
// (addons/lunch/models/lunch_product.py, pinned 67611077d3ee). Recordsets,
// images, searches and writes stay with the caller.

import { domainLeaf, type OdooDomain } from './common';
import type { CalendarDate } from './dates';

export const PRODUCT_CATEGORY_ARCHIVED_MESSAGE =
  'The following product categories are archived. You should either unarchive the categories or change the category of the product.';
export const PRODUCT_SUPPLIER_ARCHIVED_MESSAGE =
  'The following suppliers are archived. You should either unarchive the suppliers or change the supplier of the product.';

/** _order = 'name'; the database collation is not reproduced. */
export function compareProductOrder(
  left: { readonly name: string },
  right: { readonly name: string },
): number {
  return left.name < right.name ? -1 : left.name > right.name ? 1 : 0;
}

/** _compute_product_image: the product image, else the category image. */
export function computeProductImage(values: {
  readonly image128: string | null;
  readonly categoryImage128: string | null;
}): string | null {
  return values.image128 || values.categoryImage128;
}

/** _compute_is_new: new_until is inclusive and empty means not new. */
export function computeIsNew(values: {
  readonly newUntil: CalendarDate | null;
  readonly today: CalendarDate;
}): boolean {
  return values.newUntil ? values.today <= values.newUntil : false;
}

/** _compute_is_favorite: the current user is in the favorite users. */
export function computeIsFavorite(values: {
  readonly userId: number;
  readonly favoriteUserIds: readonly number[];
}): boolean {
  return values.favoriteUserIds.includes(values.userId);
}

/** _compute_last_order_date: per product, the latest order date of the user, or null. */
export function computeLastOrderDates(values: {
  readonly orders: readonly { readonly productId: number | null; readonly date: CalendarDate }[];
  readonly productIds: readonly number[];
}): ReadonlyMap<number, CalendarDate | null> {
  const result = new Map<number, CalendarDate | null>();
  for (const productId of values.productIds) {
    let latest: CalendarDate | null = null;
    for (const order of values.orders) {
      if (order.productId !== productId) continue;
      if (latest === null || order.date > latest) latest = order.date;
    }
    result.set(productId, latest);
  }
  return result;
}

/** _search_is_available_at: only 'in' is implemented; no location means all products. */
export function searchIsAvailableAt(
  operator: string,
  locationIds: readonly number[],
): OdooDomain | null {
  if (operator !== 'in') return null;
  return [
    '|',
    domainLeaf('supplier_id.available_location_ids', 'in', locationIds),
    domainLeaf('supplier_id.available_location_ids', '=', false),
  ];
}

export interface ProductActiveRow {
  readonly id: number;
  readonly active: boolean;
  readonly categoryId: number | null;
  readonly categoryActive: boolean;
  readonly categoryName: string | null;
  readonly supplierId: number | null;
  readonly supplierActive: boolean;
  readonly supplierName: string | null;
}

/** _sync_active_from_related: active follows both related records. */
export function planSyncActiveFromRelated(products: readonly ProductActiveRow[]): {
  readonly archive: readonly number[];
  readonly unarchive: readonly number[];
} {
  return {
    archive: products
      .filter((product) => product.active && !(product.categoryActive && product.supplierActive))
      .map((product) => product.id),
    unarchive: products
      .filter((product) => !product.active && product.categoryActive && product.supplierActive)
      .map((product) => product.id),
  };
}

function uniqueRelatedNames(
  products: readonly ProductActiveRow[],
  id: (product: ProductActiveRow) => number | null,
  name: (product: ProductActiveRow) => string | null,
): string[] {
  const seen = new Set<number>();
  const names: string[] = [];
  for (const product of products) {
    const relatedId = id(product);
    if (relatedId === null || seen.has(relatedId)) continue;
    seen.add(relatedId);
    const relatedName = name(product);
    if (relatedName !== null) names.push(relatedName);
  }
  return names;
}

/** _check_active_categories: a message listing the archived categories, or null. */
export function checkActiveCategories(products: readonly ProductActiveRow[]): string | null {
  const invalid = products.filter((product) => product.active && !product.categoryActive);
  if (invalid.length === 0) return null;
  const names = uniqueRelatedNames(
    invalid,
    (product) => product.categoryId,
    (product) => product.categoryName,
  );
  return `${PRODUCT_CATEGORY_ARCHIVED_MESSAGE}\n${names.join('\n')}`;
}

/** _check_active_suppliers: a message listing the archived suppliers, or null. */
export function checkActiveSuppliers(products: readonly ProductActiveRow[]): string | null {
  const invalid = products.filter((product) => product.active && !product.supplierActive);
  if (invalid.length === 0) return null;
  const names = uniqueRelatedNames(
    invalid,
    (product) => product.supplierId,
    (product) => product.supplierName,
  );
  return `${PRODUCT_SUPPLIER_ARCHIVED_MESSAGE}\n${names.join('\n')}`;
}

/** write of is_favorite: link (4) or unlink (3) each product on the user. */
export function favoriteCommands(values: {
  readonly isFavorite: boolean;
  readonly productIds: readonly number[];
}): readonly (readonly [number, number])[] {
  const operation = values.isFavorite ? 4 : 3;
  return values.productIds.map((id) => [operation, id] as const);
}
