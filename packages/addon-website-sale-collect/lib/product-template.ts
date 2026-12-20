// product.template Click & Collect combination info
// (website_sale_collect/models/product_template.py).

/** The product fields that gate the in-store data (product_template.py:20-29). */
export interface CombinationProduct {
  readonly isProductVariant: boolean;
  readonly type: string;
}

/**
 * `_get_additional_combination_info` early return (product_template.py:20-29):
 * only a real variant of a Goods product gets in-store and delivery data;
 * dynamic combinations and services get empty dictionaries.
 */
export function hasInStoreCombinationInfo(product: CombinationProduct): boolean {
  return product.isProductVariant && product.type === 'consu';
}

/** The delivery method fields filtered for the website
 * (product_template.py:43-50). */
export interface WebsiteDeliveryMethod {
  readonly id: number;
  readonly websiteId: number | false;
  readonly isPublished: boolean;
  readonly deliveryType: string;
}

/**
 * The delivery method search of `_get_additional_combination_info`
 * (product_template.py:43-50): methods of this website or of no website,
 * published, and not in-store.
 */
export function filterWebsiteDeliveryMethods<T extends WebsiteDeliveryMethod>(
  deliveryMethods: readonly T[],
  websiteId: number,
): T[] {
  return deliveryMethods.filter(
    (method) =>
      (method.websiteId === false || method.websiteId === websiteId) &&
      method.isPublished &&
      method.deliveryType !== 'in_store',
  );
}

/** A delivery method with its estimated dates (product_template.py:71-79). */
export interface DeliveryEstimate {
  readonly id: number;
  readonly estimatedDates: readonly Date[];
}

/**
 * The fastest delivery method selection (product_template.py:71-79): sorted by
 * `(not estimated_dates, estimated_dates)`, so a method with a date comes
 * before one without, and the earliest date wins. Only the first date is
 * considered, matching the `[:1]` slice.
 */
export function selectFastestDeliveryMethod<T extends DeliveryEstimate>(
  deliveryMethods: readonly T[],
): T | null {
  const sorted = [...deliveryMethods].sort((left, right) => {
    const leftEmpty = left.estimatedDates.length === 0;
    const rightEmpty = right.estimatedDates.length === 0;
    if (leftEmpty !== rightEmpty) {
      return leftEmpty ? 1 : -1;
    }
    if (leftEmpty) {
      return 0;
    }
    return left.estimatedDates[0].getTime() - right.estimatedDates[0].getTime();
  });
  return sorted[0] ?? null;
}

/** Arguments of the partner country selection (product_template.py:52-62). */
export interface DeliveryCountryInput {
  readonly partnerCountryId: number | null;
  readonly isPublicUser: boolean;
  readonly userPartnerCountryId: number | null;
  readonly geoIpCountryCode: string | null;
  readonly countryIdByCode: (code: string) => number | null;
}

/**
 * The partner country selection (product_template.py:52-62): the shipping
 * partner's country, then a logged user's country, then the GeoIP country
 * code. A country that cannot be resolved stays empty.
 */
export function selectDeliveryCountry(input: DeliveryCountryInput): number | null {
  let countryId = input.partnerCountryId;
  if (countryId == null && !input.isPublicUser) {
    countryId = input.userPartnerCountryId;
  }
  if (countryId == null && input.geoIpCountryCode) {
    countryId = input.countryIdByCode(input.geoIpCountryCode);
  }
  return countryId;
}

/** Where the in-store stock data comes from (product_template.py:93-121). */
export type InStoreStockSource =
  | { readonly kind: 'selected'; readonly warehouseId: number }
  | { readonly kind: 'max-warehouse-stock' };

/**
 * The in-store stock source (product_template.py:93-121): when the order is
 * already in-store with a selected pickup location, that store's stock is
 * shown; otherwise the best stock over the in-store warehouses.
 */
export function selectInStoreStockSource(input: {
  readonly orderCarrierInStore: boolean;
  readonly pickupLocationId: number | null;
}): InStoreStockSource {
  if (input.orderCarrierInStore && input.pickupLocationId != null) {
    return { kind: 'selected', warehouseId: input.pickupLocationId };
  }
  return { kind: 'max-warehouse-stock' };
}
