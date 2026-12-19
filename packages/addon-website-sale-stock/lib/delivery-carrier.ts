// Pure ports of the website_sale_stock extensions of delivery.carrier.
// Source: odoo-old/addons/website_sale_stock/models/delivery_carrier.py
// (pinned 67611077d3ee):13-59. Record reads, the carrier integration call and
// the translated error messages stay in the caller.

// ---------------------------------------------------------------------------
// _compute_support_pickup_locations (models/delivery_carrier.py:13-18)
// ---------------------------------------------------------------------------

/**
 * _compute_support_pickup_locations (delivery_carrier.py:13-18): the carrier
 * supports pickup locations when the attribute named after its delivery type
 * exists and is truthy. `getAttribute` stands for hasattr/getattr and returns
 * undefined for a missing attribute.
 */
export function computeSupportPickupLocations(
  deliveryType: string,
  getAttribute: (name: string) => unknown,
): boolean {
  const value = getAttribute(`${deliveryType}_use_locations`);
  return value !== undefined && Boolean(value);
}

// ---------------------------------------------------------------------------
// _get_pickup_locations (models/delivery_carrier.py:26-59)
// ---------------------------------------------------------------------------

export interface PickupLookupAddress {
  readonly active: false;
  readonly country_id: bigint;
  readonly zip: string | null;
}

/**
 * _get_pickup_locations address (delivery_carrier.py:40-46): with a country,
 * the lookup uses a new inactive address holding the country and zip code;
 * without one the carrier receives an empty partner.
 */
export function buildPickupLookupAddress(input: {
  readonly zipCode: string | null;
  readonly countryId: bigint | null;
}): PickupLookupAddress | null {
  if (input.countryId === null) return null;
  return { active: false, country_id: input.countryId, zip: input.zipCode };
}

export interface PickupLocationsInput {
  /** hasattr(carrier, f"_{delivery_type}_get_close_locations"). */
  readonly hasCloseLocations: boolean;
  /** The close locations, null when the call was not made or returned none. */
  readonly pickupLocations: readonly unknown[] | null;
  /** str(UserError), null when none was raised. */
  readonly userErrorMessage: string | null;
}

export type PickupLocationsResponse =
  | { readonly pickup_locations: readonly unknown[] }
  | { readonly error: 'no-locations-available' }
  | { readonly error: 'user-error'; readonly message: string };

/**
 * _get_pickup_locations (delivery_carrier.py:47-59): a caught UserError keeps
 * its message; a missing close-locations function or no locations return the
 * no-locations error; otherwise the locations are returned. Odoo's translated
 * no-locations message is the caller's.
 */
export function buildPickupLocationsResponse(input: PickupLocationsInput): PickupLocationsResponse {
  if (!input.hasCloseLocations) return { error: 'no-locations-available' };
  if (input.userErrorMessage !== null) {
    return { error: 'user-error', message: input.userErrorMessage };
  }
  if (input.pickupLocations === null || input.pickupLocations.length === 0) {
    return { error: 'no-locations-available' };
  }
  return { pickup_locations: input.pickupLocations };
}
