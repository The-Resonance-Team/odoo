// Search domains of the French extension, as plain values.
// Source: odoo-old/addons/l10n_fr_hr_holidays/models/hr_leave.py
//   _get_durations public holiday search :119-123
// and models/hr_version.py
//   _get_version_work_entries_values leave search :23-29
// The searches themselves (and the recordset results) stay in the caller.

const DAY_MS = 86_400_000;

/** A leave's company and UTC bounds, the values the domains read. */
export interface FrenchDomainLeave {
  readonly companyId: bigint | null;
  /** `date_from`, naive UTC. */
  readonly dateFrom: Date;
  /** `date_to`, naive UTC. */
  readonly dateTo: Date;
}

/**
 * The `resource.calendar.leaves` search of `_get_durations` (hr_leave.py:119-123):
 * global holidays (no resource), of the leaves' companies or without company,
 * overlapping one day around the leaves' whole span. Null when there is no
 * leave: Odoo never searches then (max() of an empty recordset would raise).
 */
export interface FrenchPublicHolidayDomain {
  readonly resourceId: null;
  /** `company_id in fr_leaves.company_id.ids + [False]`. */
  readonly companyIdIn: readonly (bigint | null)[];
  /** `date_from < max(date_to) + 1 day`. */
  readonly dateFromBefore: Date;
  /** `date_to > min(date_from) - 1 day`. */
  readonly dateToAfter: Date;
}

export function frenchPublicHolidayDomain(
  leaves: readonly FrenchDomainLeave[],
): FrenchPublicHolidayDomain | null {
  if (leaves.length === 0) return null;
  const companyIds = [
    ...new Set(leaves.map((leave) => leave.companyId).filter((id): id is bigint => id !== null)),
  ];
  const maxDateTo = Math.max(...leaves.map((leave) => leave.dateTo.getTime()));
  const minDateFrom = Math.min(...leaves.map((leave) => leave.dateFrom.getTime()));
  return {
    resourceId: null,
    companyIdIn: [...companyIds, null],
    dateFromBefore: new Date(maxDateTo + DAY_MS),
    dateToAfter: new Date(minDateFrom - DAY_MS),
  };
}

/**
 * The `hr.leave` search of `_get_version_work_entries_values` (hr_version.py:23-29):
 * validated leaves of the French versions' employees, overlapping the
 * generation range, whose end date was pushed by the French rules.
 */
export interface FrenchWorkEntryLeaveDomain {
  readonly employeeIdIn: readonly bigint[];
  readonly state: 'validate';
  /** `date_from <= end_dt`. */
  readonly dateFromBefore: Date;
  /** `date_to >= start_dt`. */
  readonly dateToAfter: Date;
  readonly dateToChanged: true;
}

export interface FrenchWorkEntryLeaveDomainInput {
  readonly employeeIds: readonly bigint[];
  /** Generation range bounds, aware UTC instants. */
  readonly rangeStart: Date;
  readonly rangeEnd: Date;
}

export function frenchWorkEntryLeaveDomain(
  input: FrenchWorkEntryLeaveDomainInput,
): FrenchWorkEntryLeaveDomain {
  return {
    employeeIdIn: input.employeeIds,
    state: 'validate',
    dateFromBefore: input.rangeEnd,
    dateToAfter: input.rangeStart,
    dateToChanged: true,
  };
}
