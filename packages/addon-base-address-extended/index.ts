/**
 * Public base_address_extended entry point: pure street and city helpers.
 * Implementation is private under lib/ (packages/README.md).
 */

export type { StreetFields, StreetParts } from './lib/street';
export { joinStreet, splitStreet } from './lib/street';

export type { CityDisplayNameInput } from './lib/city-display-name';
export { computeCityDisplayName } from './lib/city-display-name';

export type {
  CityOnchangeInput,
  CityOnchangePlan,
  CityValue,
  ParentAddress,
} from './lib/city-onchange';
export { clearsCityOnCountryChange, planCityOnchange } from './lib/city-onchange';
