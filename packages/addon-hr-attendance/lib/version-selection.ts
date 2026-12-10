// Pure port of the hr.version attendance helpers.
// Source: odoo-old/addons/hr_attendance/models/hr_version.py (pinned
// 67611077d3ee)
//   _get_versions_by_employee_and_date :35-62
// The ORM (employee union, search, grouping) stays in the caller: the caller
// passes the searched versions grouped by employee.

import type { CalendarDate } from '@odoo/addon-hr';

/** One hr.version as the selection reads it. */
export interface VersionRecord {
  readonly id: number;
  readonly dateVersion: CalendarDate;
  readonly active: boolean;
}

export interface VersionsByEmployeeAndDateValues {
  /** `{employee_id: iterable of dates}`. */
  readonly employeeDates: ReadonlyMap<number, readonly CalendarDate[]>;
  /** The versions of those employees, grouped by employee id. */
  readonly versionsByEmployee: ReadonlyMap<number, readonly VersionRecord[]>;
}

/**
 * `_get_versions_by_employee_and_date` (:35-62): the active version of each
 * employee on each date. A date before the first version gets the first
 * version; an employee without a version gets an empty map.
 *
 * Faithful quirk: Odoo advances at most **one** version per date (a single
 * `if`, not a loop), so a date jumping over several versions selects the next
 * one only. The ledger records this.
 */
export function getVersionsByEmployeeAndDate(
  values: VersionsByEmployeeAndDateValues,
): Map<number, Map<CalendarDate, VersionRecord>> {
  const result = new Map<number, Map<CalendarDate, VersionRecord>>();
  const allDates: CalendarDate[] = [];
  for (const dates of values.employeeDates.values()) {
    allDates.push(...dates);
  }
  if (allDates.length === 0) {
    return result;
  }
  let dateTo = allDates[0];
  for (const date of allDates) {
    if (date > dateTo) {
      dateTo = date;
    }
  }

  for (const [employeeId, dates] of values.employeeDates) {
    const byDate = new Map<CalendarDate, VersionRecord>();
    result.set(employeeId, byDate);
    const versions = (values.versionsByEmployee.get(employeeId) ?? [])
      .filter((version) => version.active && version.dateVersion <= dateTo)
      .sort((left, right) =>
        left.dateVersion < right.dateVersion ? -1 : left.dateVersion > right.dateVersion ? 1 : 0,
      );
    if (versions.length === 0) {
      continue;
    }
    let versionIndex = 0;
    for (const date of [...dates].sort()) {
      if (versionIndex + 1 < versions.length && date >= versions[versionIndex + 1].dateVersion) {
        versionIndex += 1;
      }
      byDate.set(date, versions[versionIndex]);
    }
  }
  return result;
}
