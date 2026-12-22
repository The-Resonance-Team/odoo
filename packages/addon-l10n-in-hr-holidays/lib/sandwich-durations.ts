// Pure port of the _get_durations override of the Indian sandwich rule.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:246-271
//   _get_durations
// (pinned 67611077d3ee). The base durations come from addon-hr-holidays'
// getLeaveDurations; the access group and schedule hours are inputs.

import { isFullDayRequest } from './full-day';
import { applySandwichRule } from './sandwich-rule';
import { prepareSandwichContext } from './sandwich-context';
import type { SandwichContextInput, SandwichDuration } from './types';

export interface SandwichDurationsInput extends SandwichContextInput {
  /** `super()._get_durations()`: the duration pair per leave id. */
  readonly baseDurations: ReadonlyMap<bigint, SandwichDuration>;
  /** `env.user.has_group('hr_holidays.group_hr_holidays_user')`. */
  readonly hasHrHolidaysUserRight: boolean;
}

export interface SandwichDurationResult {
  readonly duration: SandwichDuration;
  /**
   * The value of `l10n_in_contains_sandwich_leaves`; null when Odoo leaves it
   * untouched because the leave was skipped.
   */
  readonly containsSandwichLeaves: boolean | null;
}

/**
 * `_get_durations` (hr_leave.py:246-271): recomputes each Indian sandwich leave
 * as days and hours, scaling the hours by the day ratio. Leaves without base
 * days, and approved leaves for users without the holidays group, are left
 * untouched (:255-259); non-full-day requests keep their base duration with the
 * flag off (:261-263).
 */
export function applySandwichToDurations(
  input: SandwichDurationsInput,
): ReadonlyMap<bigint, SandwichDurationResult> {
  const result = new Map<bigint, SandwichDurationResult>();
  for (const [id, duration] of input.baseDurations) {
    result.set(id, { duration, containsSandwichLeaves: null });
  }
  const context = prepareSandwichContext(input);
  if (context.indianLeaves.length === 0) {
    return result;
  }
  for (const leave of context.indianLeaves) {
    const base = input.baseDurations.get(leave.id);
    if (!base) {
      throw new Error(`missing base duration for leave ${leave.id}`);
    }
    const leaveDays = base.days;
    const hours = base.hours;
    if (
      !leaveDays ||
      ((leave.state === 'validate' || leave.state === 'validate1') && !input.hasHrHolidaysUserRight)
    ) {
      continue;
    }
    if (
      !isFullDayRequest({
        requestUnit: leave.requestUnit,
        requestDateFromPeriod: leave.requestDateFromPeriod,
        requestDateToPeriod: leave.requestDateToPeriod,
        hours,
        numberOfHours: leave.numberOfHours,
        defaultHours: leave.defaultHours,
      })
    ) {
      result.set(leave.id, { duration: base, containsSandwichLeaves: false });
      continue;
    }
    const updatedDays = applySandwichRule(leave, context);
    if (updatedDays && updatedDays !== leaveDays) {
      const updatedHours = leaveDays ? updatedDays * (hours / leaveDays) : hours;
      result.set(leave.id, {
        duration: { days: updatedDays, hours: updatedHours },
        containsSandwichLeaves: true,
      });
    } else {
      result.set(leave.id, { duration: base, containsSandwichLeaves: false });
    }
  }
  return result;
}
