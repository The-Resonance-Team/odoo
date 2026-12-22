// Pure port of the Indian sandwich rule itself.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:202-244
//   _l10n_in_apply_sandwich_rule
// (pinned 67611077d3ee).

import { addCalendarDays, calendarDaysBetween, compareCalendarDates } from '@odoo/addon-resource';

import { getPublicHolidayDates } from './public-holidays';
import { countAdjacentNonWorking, countDaysBySandwichPolicy, isWorkingDay } from './sandwich-days';
import { getLinkedLeaves } from './sandwich-links';
import type { SandwichContext, SandwichLeave } from './types';

export type SandwichRuleContext = Pick<
  SandwichContext,
  'leavesDatesByEmployee' | 'publicHolidaysDatesByCompany'
>;

/**
 * `_l10n_in_apply_sandwich_rule` (hr_leave.py:202-244): the number of days the
 * request covers once weekends and company holidays between or next to linked
 * leaves are added. Returns 0 when the request has no dates (:204-205), when it
 * is entirely non-working with no working day inside (:213-217), or when no
 * day is left. The caller keeps the base duration when the result is 0.
 */
export function applySandwichRule(leave: SandwichLeave, context: SandwichRuleContext): number {
  if (leave.requestDateFrom === null || leave.requestDateTo === null) {
    return 0;
  }
  const dateFrom = leave.requestDateFrom;
  const dateTo = leave.requestDateTo;
  const publicHolidayDates = getPublicHolidayDates(leave, context.publicHolidaysDatesByCompany);
  const isNonWorkingFrom = !isWorkingDay(dateFrom, publicHolidayDates, leave.calendar);
  const isNonWorkingTo = !isWorkingDay(dateTo, publicHolidayDates, leave.calendar);

  if (isNonWorkingFrom && isNonWorkingTo) {
    const span = calendarDaysBetween(dateFrom, dateTo);
    let hasWorkingDay = false;
    for (let offset = 1; offset < span; offset += 1) {
      if (isWorkingDay(addCalendarDays(dateFrom, offset), publicHolidayDates, leave.calendar)) {
        hasWorkingDay = true;
        break;
      }
    }
    if (!hasWorkingDay) {
      return 0;
    }
  }

  let totalLeaves = countDaysBySandwichPolicy(leave, dateFrom, dateTo, publicHolidayDates);
  const linked = getLinkedLeaves([leave], context);
  const linkedBeforeLeave = linked.before[0] ?? null;
  const linkedAfterLeave = linked.after[0] ?? null;
  // Only expand the current leave when the linked record starts before it (:224).
  const hasPreviousLink = Boolean(
    linkedBeforeLeave &&
    linkedBeforeLeave.requestDateFrom !== null &&
    compareCalendarDates(linkedBeforeLeave.requestDateFrom, dateFrom) < 0,
  );
  const hasNextLink = Boolean(
    linkedAfterLeave &&
    linkedAfterLeave.requestDateFrom !== null &&
    compareCalendarDates(linkedAfterLeave.requestDateFrom, dateTo) > 0,
  );

  if (hasPreviousLink) {
    totalLeaves += countAdjacentNonWorking(leave, dateFrom, publicHolidayDates, {
      reverse: true,
    });
  } else if (isNonWorkingFrom) {
    totalLeaves -= countAdjacentNonWorking(leave, dateFrom, publicHolidayDates, {
      includeStart: true,
    });
  }

  if (hasNextLink) {
    totalLeaves += countAdjacentNonWorking(leave, dateTo, publicHolidayDates);
  } else if (isNonWorkingTo) {
    totalLeaves -= countAdjacentNonWorking(leave, dateTo, publicHolidayDates, {
      reverse: true,
      includeStart: true,
    });
  }
  return totalLeaves;
}
