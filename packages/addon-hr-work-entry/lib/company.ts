// Pure port of Odoo 20 res.company work entry behavior.
// Source: odoo-old/addons/hr_work_entry/models/res_company.py (pinned
// 67611077d3ee). Searches, the ORM and the company recordset stay in the
// caller.

/** `hr.work.entry.type` row as a country-scoped search would return it. */
export interface CountryScopedType {
  readonly id: bigint;
  readonly code: string;
  readonly countryId: bigint | null;
  /** `country_id.code` (the related `country_code`); null without a country. */
  readonly countryCode?: string | null;
}

export interface DefaultAttendanceWorkEntryTypeValues {
  /** `self.country_id.code`. */
  readonly companyCountryCode: string | null;
  /** `env.company.country_id.code`, the fallback when the company has no country. */
  readonly envCompanyCountryCode: string | null;
  /** Every type the search could return. */
  readonly types: readonly CountryScopedType[];
  /** `hr_work_entry.generic_work_entry_type_attendance`, the xmlid fallback. */
  readonly genericAttendanceTypeId?: bigint | null;
}

/**
 * `_get_default_attendance_work_entry_type` (:13-26): the `002.00`
 * (attendance) type of the company's country, else the generic attendance
 * type. The country is the company's, or the environment company's when the
 * record has none.
 */
export function getDefaultAttendanceWorkEntryTypeId(
  values: DefaultAttendanceWorkEntryTypeValues,
): bigint | null {
  const countryCode = values.companyCountryCode ?? values.envCompanyCountryCode;
  const countryType = values.types.find(
    (type) => type.code === '002.00' && (type.countryCode ?? null) === countryCode,
  );
  return countryType?.id ?? values.genericAttendanceTypeId ?? null;
}

export interface AllowedWorkEntryTypeValues {
  /** `company.country_id.id`. */
  readonly companyCountryId: bigint | null;
  /** `env.company.country_id.id`, the fallback when the company has no country. */
  readonly envCompanyCountryId: bigint | null;
  /** Every type, as the two searches would see them. */
  readonly types: readonly CountryScopedType[];
}

/**
 * `_compute_allowed_work_entry_type_ids` (:28-36): the types of the company
 * country, else the generic ones (no country) when the country has none or
 * there is no country at all. The port returns the ids of the search result.
 */
export function computeAllowedWorkEntryTypeIds(values: AllowedWorkEntryTypeValues): bigint[] {
  const countryId = values.companyCountryId ?? values.envCompanyCountryId;
  const hasCountryTypes =
    countryId != null && values.types.some((type) => type.countryId === countryId);
  if (countryId == null || !hasCountryTypes) {
    return values.types.filter((type) => type.countryId == null).map((type) => type.id);
  }
  return values.types.filter((type) => type.countryId === countryId).map((type) => type.id);
}
