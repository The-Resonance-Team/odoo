// Pure ports of hr.leave's date-based constraints.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _check_max_absence_per_day :1487-1521
//   _check_date                :1523-1531
//   _check_date_state          :1533-1547
// The checks return the message Odoo raises (or null); the caller raises it.

import { type CalendarDate, calendarDaysBetween } from '@odoo/addon-resource';

import type { RequestUnit } from './allowed-durations';
import { floatCompare } from './float-utils';

export interface MaxAbsencePerDayInput {
  readonly requestUnit: RequestUnit;
  /** `work_entry_type_id.count_as`. */
  readonly countAs: string;
  /** `resource_calendar_id or employee_id.resource_calendar_id` is set. */
  readonly hasCalendar: boolean;
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
  readonly numberOfHours: number;
  /** `calendar.get_work_hours_count(start, end, compute_leaves=False)`, in the leave tz. */
  readonly expectedAttendanceHours: number;
  readonly calendarIsFlexible: boolean;
  /** `_get_max_allowed_absence_hours` hook; defaults to the base maximum. */
  readonly getMaxAllowedAbsenceHours?: (baseMaxHours: number) => number;
}

/**
 * `_check_max_absence_per_day` (hr_leave.py:1487-1521): an absence requested in
 * hours may not exceed the planned hours of its days (24 per day on a flexible
 * schedule). Returns the Odoo-style message or null.
 */
export function checkMaxAbsencePerDay(input: MaxAbsencePerDayInput): string | null {
  if (input.requestUnit !== 'hour' || input.countAs !== 'absence') {
    return null;
  }
  if (!input.hasCalendar || !input.requestDateFrom || !input.requestDateTo) {
    return null;
  }
  const daysSpanned = calendarDaysBetween(input.requestDateFrom, input.requestDateTo) + 1;
  const baseMaxAllowed = input.calendarIsFlexible
    ? 24 * daysSpanned
    : Math.min(input.expectedAttendanceHours, 24 * daysSpanned);
  const maxAllowed = (input.getMaxAllowedAbsenceHours ?? ((base) => base))(baseMaxAllowed);
  if (floatCompare(input.numberOfHours, maxAllowed, 2) === 1) {
    return `You cannot encode more absence hours than allowed for this period. Expected attendance: ${input.expectedAttendanceHours} hours. Maximum allowed absence: ${maxAllowed} hours. Requested absence: ${input.numberOfHours} hours.`;
  }
  return null;
}

export interface DateCheckLeave {
  readonly state: string;
  /** `dashboard_warning_message`, computed by the caller. */
  readonly dashboardWarningMessage: string | null;
}

export interface DateCheckInput {
  readonly leaves: readonly DateCheckLeave[];
  /** Context key `leave_skip_date_check`. */
  readonly skip?: boolean;
}

/**
 * `_check_date` (hr_leave.py:1523-1531): a non-refused request with an
 * overlapping-leave warning is refused. The warning is a caller-computed
 * input (its search is ORM work).
 */
export function checkDate(input: DateCheckInput): string | null {
  if (input.skip) {
    return null;
  }
  for (const leave of input.leaves) {
    if (leave.state === 'refuse' || leave.state === 'cancel') {
      continue;
    }
    if (leave.dashboardWarningMessage) {
      return leave.dashboardWarningMessage;
    }
  }
  return null;
}

export interface DateStateLeave {
  readonly state: string;
  readonly employeeName: string;
  readonly dateFrom: Date | null;
  readonly dateTo: Date | null;
}

export interface DateStateCheckInput {
  readonly leaves: readonly DateStateLeave[];
  /** Context key `leave_skip_state_check`. */
  readonly skip?: boolean;
  /** Context key `import_file`: appends the import hint. */
  readonly importFile?: boolean;
}

/**
 * `_check_date_state` (hr_leave.py:1533-1547): an approved request may not be
 * modified; it must be unapproved first. Dates are formatted as ISO UTC
 * strings, Odoo localizes them.
 */
export function checkDateState(input: DateStateCheckInput): string | null {
  if (input.skip) {
    return null;
  }
  for (const leave of input.leaves) {
    if (leave.state !== 'validate1' && leave.state !== 'validate') {
      continue;
    }
    let message = `To modify an approved time off, make sure you unapprove it first (${leave.employeeName}: ${leave.dateFrom?.toISOString() ?? ''} to ${leave.dateTo?.toISOString() ?? ''}).`;
    if (input.importFile) {
      message +=
        '\nTo import it as a new time off request instead, leave the External ID column empty.';
    }
    return message;
  }
  return null;
}
