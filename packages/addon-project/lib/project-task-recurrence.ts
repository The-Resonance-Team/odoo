// Pure ports of Odoo 20 project.task.recurrence computations.
// Source: odoo-old/addons/project/models/project_task_recurrence.py (122 lines).
// Recordsets, searches, read groups, copy commands and creates stay in the
// caller: these functions only decide a date, a predicate or a check message.
// `date_deadline` is a Datetime in Odoo; the port takes its UTC date part
// (`task.date_deadline.date()`), which is what the recurrence predicate
// compares. The time of day is preserved by the caller.

import {
  addDays,
  addMonths,
  addYears,
  type CalendarDate,
  compareCalendarDates,
} from './calendar-date';

export type RepeatUnit = 'day' | 'week' | 'month' | 'year';

export type RepeatType = 'forever' | 'until';

export interface RecurrenceRule {
  readonly repeatUnit: RepeatUnit;
  readonly repeatInterval: number;
}

const PERIOD_ADDERS: Readonly<
  Record<RepeatUnit, (date: CalendarDate, interval: number) => CalendarDate>
> = {
  day: addDays,
  // relativedelta normalizes weeks into days.
  week: (date, interval) => addDays(date, 7 * interval),
  month: addMonths,
  // relativedelta normalizes years into months.
  year: addYears,
};

/**
 * `_get_recurrence_delta` (:62-65):
 * `relativedelta(**{f"{repeat_unit}s": repeat_interval})`, applied to a date.
 * The day is clamped to the target month's last day, as dateutil does.
 */
export function addRecurrencePeriod(date: CalendarDate, rule: RecurrenceRule): CalendarDate {
  return PERIOD_ADDERS[rule.repeatUnit](date, rule.repeatInterval);
}

// _check_repeat_interval (project_task_recurrence.py:29-32)
/**
 * `repeat_interval <= 0` is rejected. A NULL column is Odoo's empty Integer,
 * cached as 0, so it is rejected too. Returns the Odoo message or null.
 */
export function checkRepeatInterval(intervals: readonly (number | null)[]): string | null {
  if (intervals.some((interval) => (interval ?? 0) <= 0)) {
    return 'The interval should be greater than 0';
  }
  return null;
}

// _check_repeat_until_date (project_task_recurrence.py:34-38)
export interface RepeatUntilCheckInput {
  readonly repeatType: RepeatType | null;
  readonly repeatUntil: CalendarDate | null;
  /** `fields.Date.context_today(self)`. */
  readonly today: CalendarDate;
}

/**
 * An `until` recurrence with an end date before today is rejected. Odoo
 * compares `< today`, so today itself passes despite the message. An unset
 * end date would raise a TypeError in Odoo; the port treats it as unset
 * (intentional difference, docs/diff/project-misc.md).
 */
export function checkRepeatUntilDate(input: RepeatUntilCheckInput): string | null {
  if (input.repeatType !== 'until' || input.repeatUntil === null) {
    return null;
  }
  return compareCalendarDates(input.repeatUntil, input.today) < 0
    ? 'The end date should be in the future'
    : null;
}

// _get_recurring_fields_to_copy / _get_recurring_fields_to_postpone
// (project_task_recurrence.py:40-50)
/** `_get_recurring_fields_to_copy` (:40-44). */
export const RECURRING_FIELDS_TO_COPY: readonly string[] = ['recurrence_id'];

/** `_get_recurring_fields_to_postpone` (:46-50). */
export const RECURRING_FIELDS_TO_POSTPONE: readonly string[] = ['date_deadline'];

// _get_last_task_id_per_recurrence_id (project_task_recurrence.py:52-60)
export interface RecurrenceMaxTaskRow {
  readonly recurrenceId: bigint;
  readonly maxTaskId: bigint;
}

/**
 * The `id:max` read group turned into a map. Odoo returns `{}` for an empty
 * recordset; that shortcut is the caller's.
 */
export function getLastTaskIdPerRecurrenceId(
  rows: readonly RecurrenceMaxTaskRow[],
): ReadonlyMap<bigint, bigint> {
  return new Map(rows.map((row) => [row.recurrenceId, row.maxTaskId]));
}

// _create_next_occurrences (project_task_recurrence.py:67-88)
export interface NextOccurrenceInput extends RecurrenceRule {
  readonly repeatType: RepeatType | null;
  /** `task.date_deadline.date()`, or null when the deadline is unset. */
  readonly dateDeadline: CalendarDate | null;
  readonly repeatUntil: CalendarDate | null;
}

/**
 * `should_create_occurrence` (:71-78): an occurrence is created while the
 * repeat is not `until`, or the task has no deadline, or the next deadline
 * date is not after the end date. An `until` recurrence without an end date
 * creates none.
 */
export function shouldCreateOccurrence(input: NextOccurrenceInput): boolean {
  if (input.repeatType !== 'until') {
    return true;
  }
  if (input.dateDeadline === null) {
    return true;
  }
  if (input.repeatUntil === null) {
    return false;
  }
  return (
    compareCalendarDates(addRecurrencePeriod(input.dateDeadline, input), input.repeatUntil) <= 0
  );
}

// _create_next_occurrences_values (project_task_recurrence.py:90-122)
export interface PostponedDeadlineInput extends RecurrenceRule {
  readonly dateDeadline: CalendarDate | null;
}

/**
 * The postponed-field block (:115-118): `value and value + delta`, so an unset
 * deadline stays unset.
 */
export function computePostponedDeadline(input: PostponedDeadlineInput): CalendarDate | null {
  return input.dateDeadline === null ? null : addRecurrencePeriod(input.dateDeadline, input);
}

export interface NextOccurrenceStageInput {
  readonly projectTypeIds: readonly bigint[];
  readonly stageId: bigint | null;
}

/**
 * The stage reset (:108): the project's first stage when the project has
 * stages, otherwise the task's stage. An empty many2one is null.
 */
export function computeNextOccurrenceStage(input: NextOccurrenceStageInput): bigint | null {
  return input.projectTypeIds.length > 0 ? input.projectTypeIds[0] : input.stageId;
}
