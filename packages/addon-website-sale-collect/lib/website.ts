// website Click & Collect behavior
// (website_sale_collect/models/website.py).

/** The delivery method fields read by `_compute_in_store_dm_id`
 * (website.py:27-40). */
export interface InStoreDeliveryMethodRef {
  readonly id: number;
  readonly deliveryType: string;
  readonly isPublished: boolean;
  readonly websiteId: number | false;
  readonly companyId: number | false;
}

/**
 * `_compute_in_store_dm_id` (website.py:27-40): the first published in-store
 * method that is not restricted to another website or company. The search is
 * the caller's; the list keeps the search order.
 */
export function selectInStoreDeliveryMethodId(
  deliveryMethods: readonly InStoreDeliveryMethodRef[],
  websiteId: number,
  companyId: number,
): number | null {
  const matching = deliveryMethods.find(
    (method) =>
      method.deliveryType === 'in_store' &&
      method.isPublished &&
      (method.websiteId === false || method.websiteId === websiteId) &&
      (method.companyId === false || method.companyId === companyId),
  );
  return matching?.id ?? null;
}

/** Arguments of `_get_product_available_qty` (website.py:42-61). */
export interface ProductAvailableQtyInput {
  readonly hasInStoreDeliveryMethod: boolean;
  readonly websiteWarehouseId: number | null;
  readonly inStoreWarehouseCompanyIds: readonly (number | null)[];
  readonly websiteCompanyId: number | null;
  readonly freeQty: number;
  readonly maxInStoreQty: number;
}

/**
 * `_get_product_available_qty` (website.py:42-61): with Click & Collect
 * enabled and either a website warehouse or a store from another company, the
 * available quantity is the maximum between the website stock and the best
 * store stock; otherwise the super quantity is kept.
 */
export function getProductAvailableQty(input: ProductAvailableQtyInput): number {
  const hasOtherCompanyWarehouse = input.inStoreWarehouseCompanyIds.some(
    (warehouseCompanyId) => warehouseCompanyId !== input.websiteCompanyId,
  );
  if (
    input.hasInStoreDeliveryMethod &&
    (input.websiteWarehouseId != null || hasOtherCompanyWarehouse)
  ) {
    return Math.max(input.freeQty, input.maxInStoreQty);
  }
  return input.freeQty;
}

/**
 * `_get_max_in_store_product_available_qty` (website.py:63-73): the maximum
 * super available quantity over the in-store warehouses, 0 when there is none
 * (Python's `max(..., default=0)`).
 */
export function getMaxInStoreProductAvailableQty(
  warehouseIds: readonly number[],
  getAvailableQty: (warehouseId: number) => number,
): number {
  if (warehouseIds.length === 0) {
    return 0;
  }
  return Math.max(...warehouseIds.map((warehouseId) => getAvailableQty(warehouseId)));
}
