// Pure port of the resource.calendar.attendance checks.
// Source: odoo-old/addons/resource/models/resource_calendar_attendance.py
// (pinned 67611077d3ee). Checks return Odoo's message (or null when valid)
// instead of raising UserError/ValidationError; SQL constraints at :71-89 are
// ported as the three-valued CHECK they are.

import { compareDates, toIsoDate } from './plain-date';
import type { AttendanceHours, IdentifiedAttendance } from './attendance-types';

/**
 * Number of intervals after `Intervals(..., keep_distinct=True)`
 * normalization (odoo/tools/intervals.py): empty intervals are discarded,
 * overlapping ones merge, adjacent ones stay distinct.
 */
function countMergedIntervals(attendances: readonly AttendanceHours[]): number {
  const intervals = attendances
    .filter((attendance) => attendance.hourFrom < attendance.hourTo)
    .map((attendance) => [attendance.hourFrom, attendance.hourTo] as const)
    .sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  let merged = 0;
  let currentEnd = Number.NEGATIVE_INFINITY;
  for (const [start, end] of intervals) {
    if (start >= currentEnd) {
      merged += 1;
      currentEnd = end;
    } else {
      currentEnd = Math.max(currentEnd, end);
    }
  }
  return merged;
}

export interface AttendanceIssueOptions {
  /** Odoo uses `format_date(env, date)`; ISO keeps the port deterministic. */
  readonly formatDate?: (date: Date) => string;
}

/**
 * `_check_attendance_for_date` (resource_calendar_attendance.py:102-118):
 * more than 24 hours on a day, a mix of duration-based and time-based lines,
 * or overlapping time-based lines. Returns the header and issue Odoo reports,
 * or null.
 */
export function checkAttendanceForDate(
  attendances: readonly AttendanceHours[],
  checkDate?: Date | string | null,
  options: AttendanceIssueOptions = {},
): string | null {
  let issue: string | null = null;
  const totalDuration = attendances.reduce(
    (total, attendance) => total + attendance.durationHours,
    0,
  );
  if (totalDuration > 24) {
    issue = 'Total duration of attendances cannot exceed 24 hours';
  } else if (new Set(attendances.map((attendance) => attendance.durationBased)).size > 1) {
    issue = "You can't have duration based and time based attendances on the same day";
  } else if (
    attendances[0] &&
    !attendances[0].durationBased &&
    attendances.length !== countMergedIntervals(attendances)
  ) {
    issue = 'Overlap of attendances';
  }
  if (!issue) {
    return null;
  }
  let header = 'Issue:';
  if (checkDate instanceof Date) {
    header = `Issue on ${(options.formatDate ?? toIsoDate)(checkDate)}:`;
  } else if (typeof checkDate === 'string') {
    header = `Issue on ${checkDate}:`;
  }
  return `${header}\n${issue}`;
}

const DAYOFWEEK_LABELS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/**
 * `_check_attendances_fixed_for_calendar`
 * (resource_calendar_attendance.py:201-208): each day of the week with more
 * than one line is validated together, but only when one of the saved ids is
 * in it. Returns the first issue Odoo would raise.
 */
export function checkFixedCalendarAttendances(
  attendances: readonly IdentifiedAttendance[],
  idsToCheck: ReadonlySet<number>,
): string | null {
  const groups = new Map<string, IdentifiedAttendance[]>();
  for (const attendance of attendances) {
    const group = groups.get(attendance.dayofweek);
    if (group) {
      group.push(attendance);
    } else {
      groups.set(attendance.dayofweek, [attendance]);
    }
  }
  for (const [dayofweek, group] of groups) {
    if (!group.some((attendance) => idsToCheck.has(attendance.id))) {
      continue;
    }
    if (group.length > 1) {
      const issue = checkAttendanceForDate(group, DAYOFWEEK_LABELS[Number(dayofweek)] ?? dayofweek);
      if (issue) {
        return issue;
      }
    }
  }
  return null;
}

export interface ExcludedOccurrenceValues {
  readonly date: Date | null;
  readonly recurrencyExcludedOccurrences: readonly string[] | null;
}

/**
 * `_check_prevent_date_on_excluded_occurences`
 * (resource_calendar_attendance.py:266-271): a line cannot start on a date the
 * same recurrence excludes.
 */
export function checkPreventDateOnExcludedOccurrence(
  values: ExcludedOccurrenceValues,
): string | null {
  if (
    values.date &&
    (values.recurrencyExcludedOccurrences ?? []).includes(toIsoDate(values.date))
  ) {
    return 'This date is excluded of the recurrency, to start a new one on this date you should create it from scratch';
  }
  return null;
}

/**
 * SQL constraint `_check_interval` (:71-75): `recurrency IS NOT TRUE OR
 * recurrency_interval >= 1`. A NULL interval passes, as in SQL.
 */
export function checkRecurrencyInterval(
  recurrency: boolean | null,
  interval: number | null,
): string | null {
  if (recurrency !== true || interval == null) {
    return null;
  }
  return interval >= 1 ? null : 'The recurrency interval should be greater than 0';
}

/**
 * SQL constraint `_check_duration_hours` (:76-80): `duration_hours > 0 AND
 * duration_hours <= 24`. NULL passes.
 */
export function checkDurationHoursRange(durationHours: number | null): string | null {
  if (durationHours == null) {
    return null;
  }
  return durationHours > 0 && durationHours <= 24
    ? null
    : 'The attendance should have a duration between 0 and 24 hours';
}

/**
 * SQL constraint `_check_count` (:81-85): `recurrency IS NOT TRUE OR
 * recurrency_end_type != 'times' OR recurrency_count > 0`. NULL passes.
 */
export function checkRecurrencyCount(
  recurrency: boolean | null,
  endType: string | null,
  count: number | null,
): string | null {
  if (recurrency !== true || endType !== 'times' || count == null) {
    return null;
  }
  return count > 0 ? null : 'The recurrency count should be greater than 0';
}

/**
 * SQL constraint `_check_recurrency_until` (:86-89): `recurrency IS NOT
 * TRUE OR recurrency_until >= date`. NULL passes.
 */
export function checkRecurrencyUntilDate(
  recurrency: boolean | null,
  until: Date | null,
  date: Date | null,
): string | null {
  if (recurrency !== true || until == null || date == null) {
    return null;
  }
  return compareDates(until, date) >= 0
    ? null
    : 'A recurrency should finish after the first occurence';
}
