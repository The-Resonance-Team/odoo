// Pure work-entry-type helpers of Odoo 20 hr.leave (hr_holidays).
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py:70-102 and :297-310
// (pinned 67611077d3ee). The ORM searches and the form view stay with the
// caller; these functions decide over the types they return.

import type { RequestUnit } from './work-entry-type-fields';

export interface SelectableWorkEntryType {
  readonly id: bigint;
  readonly countryId: bigint | null;
  readonly timeOffSelectable: boolean;
}

export interface AllowedWorkEntryTypeValues {
  readonly companyCountryId: bigint | null;
  readonly isTimeOffManager: boolean;
  /**
   * Every active hr.work.entry.type in default order (`sequence`): the
   * country check counts all of them, not only the selectable ones.
   */
  readonly types: readonly SelectableWorkEntryType[];
}

/**
 * `_compute_allowed_work_entry_type_ids` (hr_leave.py:297-310): managers see
 * every type, others only the selectable ones; the company country's types
 * are kept when it has any, else the generic (no country) ones.
 */
export function computeAllowedWorkEntryTypeIds(values: AllowedWorkEntryTypeValues): bigint[] {
  const country = values.companyCountryId;
  const hasCountryTypes =
    country != null && values.types.some((type) => type.countryId === country);
  const countryId = hasCountryTypes ? country : null;
  return values.types
    .filter(
      (type) => (values.isTimeOffManager || type.timeOffSelectable) && type.countryId === countryId,
    )
    .map((type) => type.id);
}

export interface DefaultWorkEntryTypeValues {
  /** The `work_entry_type_display_name` context key, true when absent. */
  readonly workEntryTypeDisplayName?: boolean;
  /** `work_entry_type_id` is among the requested fields. */
  readonly workEntryTypeInFields: boolean;
  readonly currentWorkEntryTypeId: bigint | null;
  /** `default_work_entry_type_request_unit`, null when absent. */
  readonly requestUnit?: RequestUnit | null;
  /** The types matching the default domain, in sequence order. */
  readonly workEntryTypes: readonly { readonly id: bigint; readonly requestUnit: RequestUnit }[];
}

/**
 * The work entry type selection of `default_get` (hr_leave.py:74-95): when the
 * display name is enabled, the field is requested and none is set yet, prefer
 * an hourly type for an hourly request, else the first type. Odoo's
 * `test_get_default_work_entry_type` covers the three cases
 * (tests/test_leave_requests.py:1856-1902).
 */
export function selectDefaultWorkEntryType(values: DefaultWorkEntryTypeValues): bigint | null {
  if (
    !(values.workEntryTypeDisplayName ?? true) ||
    !values.workEntryTypeInFields ||
    values.currentWorkEntryTypeId != null
  ) {
    return values.currentWorkEntryTypeId;
  }
  const wantsHour = values.requestUnit === 'hour';
  const selected =
    values.workEntryTypes.find((type) => !wantsHour || type.requestUnit === 'hour') ??
    values.workEntryTypes[0];
  return selected?.id ?? null;
}
