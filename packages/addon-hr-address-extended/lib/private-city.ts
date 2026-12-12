// Pure port of the hr.version private-address helpers.
// Sources: odoo-old/addons/hr_address_extended/models/hr_version.py
// _compute_private_city_id :17-21 and _inverse_private_city_id :23-28, and
// odoo-old/addons/hr_address_extended/models/hr_employee.py
// _onchange_private_city_id :7-9, which delegates to the version inverse.
// Plain values only: no ORM, recordsets or database.

/** The `res.city` values the Odoo methods read, already resolved. */
export interface CityRef {
  readonly id: bigint;
  readonly name: string;
  readonly zipcode?: string | null;
  /** `city.state_id`; Odoo's False is `null`. */
  readonly stateId?: bigint | null;
}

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
