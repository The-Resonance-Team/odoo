// Pure port of hr.leave's multi-version contract check.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _get_overlapping_contracts :678-694 (the search domain is the caller's)
//   _check_contracts          :696-725

import { type CalendarDate, isOverlappingPeriod } from '@odoo/addon-hr';

/** An `hr.version` in contract of the employee. */
export interface LeaveContractVersion {
  readonly name: string | null;
  readonly employeeName: string | null;
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
  readonly contractDateStart: CalendarDate | null;
  readonly resourceCalendarId: bigint | null;
}

export interface ContractCheckLeave {
  readonly id: bigint;
  readonly displayName: string;
  readonly employeeId: bigint | null;
  /** `time_rule_id`: time rule outputs skip the check. */
  readonly timeRuleId: bigint | null;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  /** Every version of the employee in contract, from the caller's search. */
  readonly versions: readonly LeaveContractVersion[];
}

export interface ContractCheckInput {
  readonly leaves: readonly ContractCheckLeave[];
  /** Context key `skip_leave_version_check`. */
  readonly skip?: boolean;
}

/**
 * `_check_contracts` (hr_leave.py:696-725): a time off spanning versions with
 * different working schedules is refused. Returns the first Odoo report as a
 * one-line descriptor, or null; Odoo raises ValidationError.
 */
export function checkContracts(input: ContractCheckInput): string | null {
  if (input.skip) {
    return null;
  }
  for (const leave of input.leaves) {
    if (leave.employeeId === null || leave.timeRuleId !== null) {
      continue;
    }
    const versions = leave.versions.filter((version) =>
      isOverlappingPeriod({
        contractDateStart: version.contractDateStart,
        dateStart: version.dateStart,
        dateEnd: version.dateEnd,
        dateFrom: leave.requestDateFrom,
        dateTo: leave.requestDateTo,
      }),
    );
    // len(versions.resource_calendar_id): a recordset of distinct calendars,
    // unset calendars excluded.
    const calendars = new Set(
      versions.map((version) => version.resourceCalendarId).filter((id) => id !== null),
    );
    if (calendars.size > 1) {
      const versionNames = versions
        .map(
          (version) =>
            `'${version.name ?? version.employeeName ?? ''}' from ${version.dateStart} to ${version.dateEnd ?? 'undefined'}`,
        )
        .join(', ');
      return `A leave cannot be set across multiple versions with different working schedules. Time off: ${leave.displayName}. Versions: ${versionNames}`;
    }
  }
  return null;
}
