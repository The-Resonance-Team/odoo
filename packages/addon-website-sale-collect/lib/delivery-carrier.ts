// delivery.carrier Click & Collect behavior
// (website_sale_collect/models/delivery_carrier.py).

import { IN_STORE_DELIVERY_TYPE } from './constants';
import type { PickupLocationValues } from './pickup-location';

/** The delivery method fields read by the constraints (delivery_carrier.py:24-48). */
export interface InStoreCarrier {
  readonly id: number;
  readonly deliveryType: string;
  readonly isPublished: boolean;
  readonly companyId: number | null;
  readonly warehouseIds: readonly number[];
  readonly warehouseCompanyIds: readonly (number | null)[];
}

/** Default integration values of an in-store delivery method (delivery_carrier.py:80-88). */
export interface InStoreDefaultValues {
  integration_level: 'rate';
  allow_cash_on_delivery: false;
  country_ids: false;
  state_ids: false;
  zip_prefix_ids: false;
}

/**
 * `_get_in_store_default_vals` (delivery_carrier.py:80-88): an in-store
 * method is rated by its own logic, never cash on delivery, and does not
 * restrict countries, states or zip prefixes.
 */
export function getInStoreDefaultVals(): InStoreDefaultValues {
  return {
    integration_level: 'rate',
    allow_cash_on_delivery: false,
    country_ids: false,
    state_ids: false,
    zip_prefix_ids: false,
  };
}

/**
 * `_check_in_store_dm_has_warehouses_when_published` (delivery_carrier.py:24-35):
 * a published in-store method needs at least one warehouse. Odoo raises a
 * ValidationError; this throws an Error with the same message.
 */
export function checkInStoreDmHasWarehousesWhenPublished(
  deliveryMethods: readonly InStoreCarrier[],
): void {
  if (
    deliveryMethods.some(
      (method) =>
        method.deliveryType === IN_STORE_DELIVERY_TYPE &&
        method.isPublished &&
        method.warehouseIds.length === 0,
    )
  ) {
    throw new Error('The delivery method must have at least one warehouse to be published.');
  }
}

/**
 * `_check_warehouses_have_same_company` (delivery_carrier.py:37-48): every
 * warehouse with a company must share the in-store method's company.
 */
export function checkWarehousesHaveSameCompany(deliveryMethods: readonly InStoreCarrier[]): void {
  for (const method of deliveryMethods) {
    if (
      method.deliveryType === IN_STORE_DELIVERY_TYPE &&
      method.companyId != null &&
      method.warehouseCompanyIds.some(
        (warehouseCompanyId) =>
          warehouseCompanyId != null && method.companyId !== warehouseCompanyId,
      )
    ) {
      throw new Error('The delivery method and a warehouse must share the same company');
    }
  }
}

/**
 * `_compute_support_pickup_locations` (delivery_carrier.py:19-22): in-store
 * methods always support pickup locations; every other method keeps the super
 * value computed on the complement.
 */
export function computeSupportPickupLocations(
  deliveryType: string,
  superSupport: boolean,
): boolean {
  return deliveryType === IN_STORE_DELIVERY_TYPE ? true : superSupport;
}

/**
 * `_get_delivery_estimate_supported_types` (delivery_carrier.py:75-78):
 * in-store methods support delivery estimates too.
 */
export function getDeliveryEstimateSupportedTypes(superTypes: readonly string[]): string[] {
  return [...superTypes, IN_STORE_DELIVERY_TYPE];
}

/** The rate result of an in-store delivery method (delivery_carrier.py:160-166). */
export interface InStoreRate {
  success: true;
  price: number;
  error_message: false;
  warning_message: false;
}

/**
 * `in_store_rate_shipment` (delivery_carrier.py:160-166): in-store delivery is
 * always available at the carrier product's list price.
 */
export function inStoreRateShipment(productListPrice: number): InStoreRate {
  return {
    success: true,
    price: productListPrice,
    error_message: false,
    warning_message: false,
  };
}

/**
 * The product id parsing of `_in_store_get_close_locations`
 * (delivery_carrier.py:103-108): a falsy id selects no product, a non-integer
 * id is swallowed like Python's ValueError, and an integer id selects it.
 */
export function parseProductId(productId: string | number | null | undefined): number | null {
  if (!productId) {
    return null;
  }
  if (typeof productId === 'number') {
    return Number.isInteger(productId) ? productId : null;
  }
  const trimmed = productId.trim();
  return /^[+-]?\d+$/.test(trimmed) ? Number(trimmed) : null;
}

/**
 * The company resolution of `create` (delivery_carrier.py:57-63): an explicit
 * value wins, then the carrier product's company, then the current company.
 */
export function resolveInStoreCompanyId(
  valuesCompanyId: number | null | undefined,
  productCompanyId: number | null | undefined,
  envCompanyId: number,
): number {
  return valuesCompanyId ?? productCompanyId ?? envCompanyId;
}

/** Values written when creating an in-store delivery method (delivery_carrier.py:50-68). */
export interface InStoreCreateValues extends InStoreDefaultValues {
  warehouse_ids: number[];
  is_published: boolean;
}

/**
 * `create`/`write` value preparation (delivery_carrier.py:50-73): the defaults
 * plus the warehouses to link and the published flag. The warehouse search and
 * the many2many command are the caller's; `warehouse_ids` is the resolved id
 * list.
 */
export function prepareInStoreCreateValues<T extends Record<string, unknown>>(
  values: T,
  warehouseIds: readonly number[],
): T & InStoreCreateValues {
  return {
    ...values,
    ...getInStoreDefaultVals(),
    warehouse_ids: [...warehouseIds],
    is_published: warehouseIds.length > 0,
  };
}

/** A country shown in the location selector's menu (delivery_carrier.py:139-148). */
export interface CountryRef {
  readonly id: number;
  readonly name: string;
  readonly code: string;
  readonly imageUrl: string;
}

/** One menu choice of the location selector (delivery_carrier.py:140-147). */
export interface CountryChoice {
  label: string;
  value: { name: string; code: string; image_url: string };
}

/** One warehouse's contribution to `_in_store_get_close_locations` (delivery_carrier.py:116-137). */
export interface CloseLocationWarehouse<TValues extends PickupLocationValues> {
  readonly pickupLocationValues: TValues | null;
  readonly stockData: Record<string, unknown> | null;
  readonly distance: number;
  readonly country: CountryRef | null;
}

/** The formatted close locations (delivery_carrier.py:150-157). */
export interface CloseLocations<TValues extends PickupLocationValues> {
  country_data: CountryChoice[];
  pickup_location_data: (TValues & {
    additional_data?: { in_store_stock_data: Record<string, unknown> };
    distance: number;
  })[];
}

/**
 * `_in_store_get_close_locations` assembly (delivery_carrier.py:116-157):
 * warehouses with empty values are skipped, stock data becomes
 * `additional_data` only when non-empty, locations are sorted by distance and
 * each distinct country becomes one menu choice.
 *
 * Odoo iterates a set of country records, whose order is unspecified; this
 * keeps first-seen order, which is a valid order of the same set.
 */
export function assembleCloseLocations<TValues extends PickupLocationValues>(
  warehouses: readonly CloseLocationWarehouse<TValues>[],
): CloseLocations<TValues> {
  const pickupLocationData: CloseLocations<TValues>['pickup_location_data'] = [];
  const countries = new Map<number, CountryRef>();
  for (const warehouse of warehouses) {
    if (!warehouse.pickupLocationValues) {
      continue;
    }
    const stockData = warehouse.stockData;
    const hasStockData = stockData !== null && Object.keys(stockData).length > 0;
    const entry = {
      ...warehouse.pickupLocationValues,
      distance: warehouse.distance,
      ...(hasStockData ? { additional_data: { in_store_stock_data: stockData } } : {}),
    };
    pickupLocationData.push(entry);
    if (warehouse.country) {
      countries.set(warehouse.country.id, warehouse.country);
    }
  }
  pickupLocationData.sort((left, right) => left.distance - right.distance);
  return {
    country_data: [...countries.values()].map((country) => ({
      label: country.name,
      value: { name: country.name, code: country.code, image_url: country.imageUrl },
    })),
    pickup_location_data: pickupLocationData,
  };
}

/**
 * `_get_pickup_locations` country lookup (delivery_carrier.py:168-177): a
 * country code from the selector replaces the shipping partner's country.
 * The country search is the caller's; `countryIdByCode` resolves it.
 */
export function resolvePickupCountryId(
  countryId: number | null,
  countryCode: string | null | undefined,
  countryIdByCode: (code: string) => number | null,
): number | null {
  if (countryCode) {
    return countryIdByCode(countryCode);
  }
  return countryId;
}
