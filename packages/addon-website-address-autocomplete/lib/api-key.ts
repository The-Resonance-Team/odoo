// Google Places API key selection for the website address autocomplete.
// Source: odoo-old/addons/website_address_autocomplete/controllers/main.py
// _get_api_key :8-11; models/website.py has_google_places_api_key :15-16 and
// google_places_api_key :12-14; data/neutralize.sql :2-3.

/** Key stored by data/neutralize.sql to disable the real Google Places call. */
export const NEUTRALIZED_GOOGLE_PLACES_API_KEY = 'dummy';

/**
 * Odoo `website.has_google_places_api_key()` (:15-16): truthy when the
 * website carries a Google Places API key. The sudo/read ACL is the caller's.
 */
export function hasGooglePlacesApiKey(key: string | false | null | undefined): boolean {
  return Boolean(key);
}

/**
 * Template `address_form_autocomplete_enabled`: the street input's
 * `data-autocomplete-enabled` attribute is "1" when the key is present, else
 * "0" (views/templates.xml :8-10).
 */
export function autocompleteEnabledAttrValue(key: string | false | null | undefined): '1' | '0' {
  return hasGooglePlacesApiKey(key) ? '1' : '0';
}

/**
 * The result of selecting which API key source to use.
 * - `website`: use the website's own key (public/frontend requests). Odoo
 *   returns it as-is, even when falsy, and does not fall back to config
 *   parameters.
 * - `employees`: delegate to the parent controller, which reads the global
 *   `google.places_api_key` / `google_maps.api_key` config parameters and may
 *   raise an access error.
 */
export type PlacesApiKeySelection =
  | { source: 'website'; key: string | false | null | undefined }
  | { source: 'employees' };

/**
 * Port of `WebsiteAddressAutoCompleteController._get_api_key` (:8-11).
 *
 * When `useEmployeesKey` is false, the website key is selected directly
 * (the frontend/public path). When true, the decision is delegated to the
 * employees/global-key path handled by the parent google autocomplete
 * controller.
 */
export function selectPlacesApiKey(input: {
  useEmployeesKey: boolean;
  websiteKey: string | false | null | undefined;
}): PlacesApiKeySelection {
  if (!input.useEmployeesKey) {
    return { source: 'website', key: input.websiteKey };
  }
  return { source: 'employees' };
}
