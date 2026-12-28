/**
 * Public entry point: pure ports of Odoo 20 website_address_autocomplete
 * behavior (website-scoped Google Places API key selection and enablement,
 * neutralization, and portal address-form autocomplete decisions). Implementation
 * lives in lib/ and is private (packages/README.md). The ORM fields, settings
 * view, portal template, HTTP controller wiring, frontend interaction/DOM,
 * assets and tours are not ported; docs/diff/website_address_autocomplete.md
 * maps every method to ported, gap or out of scope.
 */

export {
  NEUTRALIZED_GOOGLE_PLACES_API_KEY,
  autocompleteEnabledAttrValue,
  hasGooglePlacesApiKey,
  selectPlacesApiKey,
} from './lib/api-key';
export type { PlacesApiKeySelection } from './lib/api-key';

export {
  PORTAL_AUTOCOMPLETE_DEBOUNCE_MS,
  PORTAL_AUTOCOMPLETE_MIN_LENGTH,
  PORTAL_AUTOCOMPLETE_SELECTOR,
  PORTAL_AUTOCOMPLETE_TRIGGER_INPUTS,
  planPortalAddressFormUpdate,
  shouldTriggerPortalAutocomplete,
} from './lib/portal-form';
export type { PortalAddressDetails, PortalAddressFormUpdate } from './lib/portal-form';
