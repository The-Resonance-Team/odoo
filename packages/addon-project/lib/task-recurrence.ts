// Pure ports of the project.task recurrence computes.
// Source: odoo-old/addons/project/models/project_task.py
//   _compute_repeat          :540-551
//   _compute_recurring_count :554-560
// `default_get` and `_read_group` results are inputs; the ORM stays in the
// caller.

export interface RepeatValues {
  readonly repeatInterval: number | null;
  readonly repeatUnit: string | null;
  readonly repeatType: string | null;
  /** A calendar date, 'YYYY-MM-DD'. */
  readonly repeatUntil: string | null;
}

export interface RepeatInput {
  /** `recurrence_id.sudo()[f]` for the four fields; null when there is no recurrence. */
  readonly recurrenceValues: RepeatValues | null;
  readonly recurringTask: boolean;
  /** `default_get(['repeat_interval', 'repeat_unit', 'repeat_type', 'repeat_until'])`. */
  readonly defaults: Partial<RepeatValues>;
}

/**
 * `_compute_repeat` (project_task.py:540-551): a task with a recurrence copies
 * it, a recurrent task takes the field defaults, and any other task clears the
 * four fields. Odoo assigns `False` per field; `null` stands for it (an
 * Integer stores 0).
 */
export function computeRepeatValues(input: RepeatInput): RepeatValues {
  if (input.recurrenceValues) return input.recurrenceValues;
  if (input.recurringTask) {
    return {
      repeatInterval: input.defaults.repeatInterval ?? null,
      repeatUnit: input.defaults.repeatUnit ?? null,
      repeatType: input.defaults.repeatType ?? null,
      repeatUntil: input.defaults.repeatUntil ?? null,
    };
  }
  return { repeatInterval: null, repeatUnit: null, repeatType: null, repeatUntil: null };
}

export interface RecurringCountInput {
  readonly recurrenceId: number | null;
  /**
   * `_read_group([('recurrence_id', 'in', ids)], ['recurrence_id'],
   * ['__count'])`, keyed by recurrence id.
   */
  readonly countByRecurrenceId: ReadonlyMap<number, number>;
}

/**
 * `_compute_recurring_count` (project_task.py:554-560): a task without a
 * recurrence counts 0; otherwise the number of tasks sharing its recurrence.
 */
export function computeRecurringCount(input: RecurringCountInput): number {
  if (input.recurrenceId === null) return 0;
  return input.countByRecurrenceId.get(input.recurrenceId) ?? 0;
}
