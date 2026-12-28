// Portal address form autocomplete decisions.
// Source: odoo-old/addons/website_address_autocomplete/static/src/interactions/address_form.js
// and views/templates.xml.

/** Debounce delay for street input lookups (:14-15). */
export const PORTAL_AUTOCOMPLETE_DEBOUNCE_MS = 200;

/** Minimum input length before searching (:38). */
export const PORTAL_AUTOCOMPLETE_MIN_LENGTH = 5;

/** The street input selector that gates the interaction (templates.xml :7-11). */
export const PORTAL_AUTOCOMPLETE_SELECTOR = "input[name='street'][data-autocomplete-enabled='1']";

/** Input names that trigger a search (:14-15). */
export const PORTAL_AUTOCOMPLETE_TRIGGER_INPUTS = ['street', 'street_name'] as const;

/** Whether the current input value is long enough to query (:38). */
export function shouldTriggerPortalAutocomplete(value: string): boolean {
  return value.length >= PORTAL_AUTOCOMPLETE_MIN_LENGTH;
}

/**
 * Address details returned by `/autocomplete/address_full` and consumed by the
 * portal form. The shape mirrors the google_address_autocomplete controller
 * response (see addon-google-address-autocomplete PlaceDetails).
 */
export type PortalAddressDetails = {
  formatted_street_number?: string | null;
  street?: string | null;
  number?: string | number | null;
  zip?: string | null;
  city?: string | null;
  street2?: string | null;
  country?: readonly [number, string] | null;
  state?: readonly [number, string] | null;
  city_id?: readonly [number, string] | null;
};

export type PortalAddressFormUpdate = {
  /** Set street (name="street") when formatted_street_number is present. */
  street?: string;
  /** Set street_name when street is present. */
  streetName?: string;
  /** Set street_number when number is present. */
  streetNumber?: string | number;
  /** Always set; cleared to "" when missing. */
  zip: string;
  /** Always set; cleared to "" when missing. */
  city: string;
  /** Always set; cleared to "" when missing. */
  street2: string;
  /** When present, set country select value and dispatch change. */
  countryId?: number;
  /** When present, wait for state options then set value and dispatch change. */
  stateId?: number;
  /** When present, wait for city options then set value and dispatch change. */
  cityId?: number;
};

/**
 * Port of AddressForm.onClickAutocompleteResult field application (:66-128).
 *
 * Returns the pure value plan. DOM concerns (element existence, MutationObserver
 * waits, change events, spinner/dropdown lifecycle) are the caller's; the plan
 * preserves Odoo's decisions: formatted_street_number gates street, street/number
 * gate their split inputs, zip/city/street2 are always cleared when missing, and
 * country/state/city ids are exposed only when present.
 */
export function planPortalAddressFormUpdate(
  details: PortalAddressDetails,
): PortalAddressFormUpdate {
  const update: PortalAddressFormUpdate = {
    zip: details.zip || '',
    city: details.city || '',
    street2: details.street2 || '',
  };

  if (details.formatted_street_number) {
    update.street = details.formatted_street_number;
  }
  if (details.street) {
    update.streetName = details.street;
  }
  if (details.number) {
    update.streetNumber = details.number;
  }
  if (details.country) {
    update.countryId = details.country[0];
  }
  if (details.state) {
    update.stateId = details.state[0];
  }
  if (details.city_id) {
    update.cityId = details.city_id[0];
  }
  return update;
}
