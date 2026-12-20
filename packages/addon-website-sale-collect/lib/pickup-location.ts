// Pickup location values of a warehouse
// (website_sale_collect/models/stock_warehouse.py:19-51).

/** The warehouse address fields read for a pickup location (stock_warehouse.py:30-47). */
export interface WarehouseAddressPartner {
  readonly name: string;
  readonly street: string | false;
  readonly city: string | false;
  readonly stateCode: string | false;
  readonly zip: string | false;
  readonly countryCode: string | false;
  readonly latitude: number;
  readonly longitude: number;
}

/** One formatted pickup location (stock_warehouse.py:35-46). */
export interface PickupLocationValues {
  readonly id: number;
  readonly name: string;
  readonly street: string;
  readonly city: string;
  readonly state: string;
  readonly zip_code: string;
  readonly country_code: string | false;
  readonly latitude: number;
  readonly longitude: number;
}

/** The coordinates to write after a geolocation attempt (stock_warehouse.py:21-33). */
export interface PickupCoordinates {
  readonly latitude: number;
  readonly longitude: number;
  readonly geolocated: boolean;
  readonly invalidated: boolean;
}

/**
 * `_prepare_pickup_location_data` geolocation part (stock_warehouse.py:21-33):
 * coordinates are missing when both are zero. A failed geolocation is flagged
 * with 1000/1000 so a bad address is not retried forever. Writing the values
 * back to the partner is the caller's.
 */
export function resolvePickupCoordinates(
  point: { readonly latitude: number; readonly longitude: number },
  geoLocalize: () => { readonly latitude: number; readonly longitude: number },
): PickupCoordinates {
  let { latitude, longitude } = point;
  let geolocated = false;
  let invalidated = false;
  if (latitude === 0 && longitude === 0) {
    geolocated = true;
    ({ latitude, longitude } = geoLocalize());
    if (latitude === 0 && longitude === 0) {
      latitude = 1000;
      longitude = 1000;
      invalidated = true;
    }
  }
  return { latitude, longitude, geolocated, invalidated };
}

/**
 * `_prepare_pickup_location_data` formatting part (stock_warehouse.py:35-51):
 * the address values, or `null` for a badly configured warehouse whose
 * partner is absent (Odoo catches AttributeError and returns {}).
 * `opening_hours`, `next_open_date` and `closing_dates` are merged by the
 * caller with `preparePickupAvailabilityData`.
 */
export function formatPickupLocationValues(
  warehouseId: number,
  partner: WarehouseAddressPartner | null,
): PickupLocationValues | null {
  if (!partner) {
    return null;
  }
  return {
    id: warehouseId,
    name: partner.name,
    street: partner.street || '',
    city: partner.city || '',
    state: partner.stateCode || '',
    zip_code: partner.zip || '',
    country_code: partner.countryCode,
    latitude: partner.latitude,
    longitude: partner.longitude,
  };
}
