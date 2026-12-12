/**
 * Public hr_address_extended entry point: pure private-address helpers.
 * Implementation is private under lib/ (packages/README.md).
 */

export type { CityRef, PrivateCityInversePlan } from './lib/private-city';
export { computePrivateCityId, planPrivateCityInverse } from './lib/private-city';
