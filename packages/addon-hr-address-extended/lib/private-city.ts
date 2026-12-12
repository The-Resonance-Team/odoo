// Pure port of the hr.version private-address helpers.
// Source: odoo-old/addons/hr_address_extended/models/hr_version.py and
// hr_employee.py (pinned 67611077d3ee)
//   _compute_private_city_id  :17-21
//   _inverse_private_city_id  :23-28
//   _onchange_private_city_id :7-9 (delegates to the version inverse)
// Plain values only: no ORM, recordsets or database.

import type { CityValue } from '@odoo/addon-base-address-extended';

/**
 * The `res.city` values the Odoo methods read, already resolved. It is the
 * shared `CityValue` of addon-base-address-extended; `id` is kept because
 * the type is shared, though these methods read only name, zip and state.
 */
export type CityRef = CityValue;

/** The fields `_inverse_private_city_id` writes on the version. */
export interface PrivateCityInversePlan {
  readonly stateId?: bigint | null;
  readonly city?: string;
  readonly zip?: string | null;
}

// _compute_private_city_id (hr_version.py:17-21): the stored city is cleared
// when the city and the version state are both set and the city belongs to a
// different state. Odoo compares recordsets, so a city without a state also
// differs from a set state.
export function computePrivateCityId(
  cityId: bigint | null | undefined,
  cityStateId: bigint | null | undefined,
  stateId: bigint | null | undefined,
): bigint | null {
  if (cityId != null && stateId != null && (cityStateId ?? null) !== stateId) {
    return null;
  }
  return cityId ?? null;
}

// _inverse_private_city_id (hr_version.py:23-28): a set city copies its state,
// name and zip onto the version. Odoo assigns False too, so a missing state or
// zip is planned as null. No city plans no write.
export function planPrivateCityInverse(city: CityRef | null | undefined): PrivateCityInversePlan {
  if (!city) {
    return {};
  }
  return { stateId: city.stateId ?? null, city: city.name, zip: city.zipcode ?? null };
}
