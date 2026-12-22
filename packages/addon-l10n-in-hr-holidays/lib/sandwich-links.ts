// Pure port of the linked-leave walk of the Indian sandwich rule.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
//   _l10n_in_find_linked_leave :95-105
//   _l10n_in_get_linked_leaves :107-120
// (pinned 67611077d3ee).

import { addCalendarDays } from '@odoo/addon-resource';

import { isFullDayRequest } from './full-day';
import { getPublicHolidayDates } from './public-holidays';
import { isWorkingDay } from './sandwich-days';
import type { CalendarDate, SandwichCalendar, SandwichContext, SandwichLeave } from './types';

export interface FindLinkedLeaveInput {
  readonly startDate: CalendarDate;
  readonly publicHolidayDates: ReadonlySet<CalendarDate>;
  readonly calendar: SandwichCalendar;
  /** The day-to-leave map of one employee. */
  readonly leavesByDate: ReadonlyMap<CalendarDate, SandwichLeave>;
  readonly reverse?: boolean;
}

/**
 * `_l10n_in_find_linked_leave` (hr_leave.py:95-105): walks up to 30 days from
 * the start (excluded) to the first working day and returns the leave of that
 * day, unless it is not a full-day request. Null is Odoo's empty recordset.
 */
export function findLinkedLeave(input: FindLinkedLeaveInput): SandwichLeave | null {
  const step = input.reverse ? -1 : 1;
  let currentDate = input.startDate;
  for (let index = 0; index < 30; index += 1) {
    currentDate = addCalendarDays(currentDate, step);
    if (isWorkingDay(currentDate, input.publicHolidayDates, input.calendar)) {
      break;
    }
  }
  const linkedLeave = input.leavesByDate.get(currentDate) ?? null;
  if (
    linkedLeave &&
    !isFullDayRequest({
      requestUnit: linkedLeave.requestUnit,
      requestDateFromPeriod: linkedLeave.requestDateFromPeriod,
      requestDateToPeriod: linkedLeave.requestDateToPeriod,
      numberOfHours: linkedLeave.numberOfHours,
      defaultHours: linkedLeave.defaultHours,
    })
  ) {
    return null;
  }
  return linkedLeave;
}

export interface LinkedLeaves {
  /** `linked_before`: the leaves found before each request, deduplicated. */
  readonly before: readonly SandwichLeave[];
  /** `linked_after`: the leaves found after each request, deduplicated. */
  readonly after: readonly SandwichLeave[];
}

type LinkedLeavesContext = Pick<
  SandwichContext,
  'leavesDatesByEmployee' | 'publicHolidaysDatesByCompany'
>;

function addUnique(target: SandwichLeave[], leave: SandwichLeave): void {
  if (!target.some((existing) => existing.id === leave.id)) {
    target.push(leave);
  }
}

/**
 * `_l10n_in_get_linked_leaves` (hr_leave.py:107-120): for every leave, the
 * neighbours found on its own calendar and company holiday map, unioned across
 * the recordset. Odoo's recordset union becomes an id-deduplicated list in
 * encounter order. A leave without request dates is skipped where Odoo would
 * raise.
 */
export function getLinkedLeaves(
  leaves: readonly SandwichLeave[],
  context: LinkedLeavesContext,
): LinkedLeaves {
  const before: SandwichLeave[] = [];
  const after: SandwichLeave[] = [];
  for (const leave of leaves) {
    if (leave.requestDateFrom === null || leave.requestDateTo === null) {
      continue;
    }
    const publicHolidayDates = getPublicHolidayDates(leave, context.publicHolidaysDatesByCompany);
    const leavesByDate = context.leavesDatesByEmployee.get(leave.employeeId) ?? new Map();
    const linkedBefore = findLinkedLeave({
      startDate: leave.requestDateFrom,
      publicHolidayDates,
      calendar: leave.calendar,
      leavesByDate,
      reverse: true,
    });
    if (linkedBefore) {
      addUnique(before, linkedBefore);
    }
    const linkedAfter = findLinkedLeave({
      startDate: leave.requestDateTo,
      publicHolidayDates,
      calendar: leave.calendar,
      leavesByDate,
      reverse: false,
    });
    if (linkedAfter) {
      addUnique(after, linkedAfter);
    }
  }
  return { before, after };
}
