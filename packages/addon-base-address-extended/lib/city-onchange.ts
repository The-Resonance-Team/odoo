// Pure port of the res.partner city/country onchange decisions.
// Source: odoo-old/addons/base_address_extended/models/res_partner.py
// _onchange_city_id :47-58 and _onchange_country_id :60-64.
// The writes themselves stay in the caller.

export interface CityValue {
  readonly id: bigint;
  readonly name: string;
  readonly zipcode?: string | null;
  readonly stateId?: bigint | null;
  readonly countryId?: bigint | null;
}

export interface ParentAddress {
  readonly cityId?: bigint | null;
  readonly zip?: string | null;
}

export interface CityOnchangeInput {
  /** `self.city_id`. */
  readonly city: CityValue | null;
  /** `self.parent_id`; only `city_id` and `zip` are read. */
  readonly parent?: ParentAddress | null;
  /** `self._origin`: whether the record already exists in the database. */
  readonly origin?: boolean;
  /** `self.zip` before the onchange. */
  readonly zip?: string | null;
}

export interface CityOnchangePlan {
  readonly city?: string | null;
  readonly stateId?: bigint | null;
  readonly zip?: string | null;
}

// Odoo distinguishes False from ''; only nullish values are normalized so the
// empty cases keep Python's equality results.
function zipValue(zip: string | null | undefined): string | null {
  return zip ?? null;
}

// _onchange_city_id (res_partner.py:47-58): the city name always wins, the
// state is copied when set, and the zip is copied unless the parent already
// shares the city and zip. Without a city, an existing record clears the three
// fields; a new record leaves them untouched.
export function planCityOnchange(input: CityOnchangeInput): CityOnchangePlan {
  const city = input.city;
  if (city) {
    const plan: { city?: string | null; stateId?: bigint | null; zip?: string | null } = {
      city: city.name,
    };
    if (city.stateId != null) {
      plan.stateId = city.stateId;
    }
    const sameParentAddress =
      input.parent != null &&
      city.id === input.parent.cityId &&
      zipValue(input.zip) === zipValue(input.parent.zip);
    if (!sameParentAddress && city.zipcode) {
      plan.zip = city.zipcode;
    }
    return plan;
  }
  if (input.origin) {
    return { city: null, stateId: null, zip: null };
  }
  return {};
}

// _onchange_country_id (res_partner.py:60-64): the city is cleared when a
// country is set and differs from the city's country. An empty city has no
// country (Odoo's False), so any country clears it.
export function clearsCityOnCountryChange(
  countryId: bigint | null | undefined,
  cityCountryId: bigint | null | undefined,
): boolean {
  return countryId != null && countryId !== (cityCountryId ?? null);
}
