// Pure port of the sandwich-context preparation.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:122-178
//   _l10n_in_prepare_sandwich_context
// (pinned 67611077d3ee). The two _read_group searches are ORM work: their
// results are the siblingLeaves and publicHolidays inputs.

import { iterateCalendarDays } from '@odoo/addon-resource';

import { isFullDayRequest } from './full-day';
import { groupPublicHolidayDatesByCompany } from './public-holidays';
import type { CalendarDate, SandwichContext, SandwichContextInput, SandwichLeave } from './types';

/**
 * `_l10n_in_prepare_sandwich_context` (hr_leave.py:122-178): the Indian,
 * sandwich-enabled leaves of the recordset, the sibling leaves of their
 * employees as a day-to-leave map (full-day requests only), and the company
 * public holidays as a day-to-holiday map. Returns empty maps when no leave is
 * Indian and sandwich-enabled (:136-137).
 */
export function prepareSandwichContext(input: SandwichContextInput): SandwichContext {
  const indianLeaves = input.leaves.filter(
    (leave) => leave.companyCountryCode === 'IN' && leave.isSandwichLeave,
  );
  if (indianLeaves.length === 0) {
    return {
      indianLeaves,
      leavesDatesByEmployee: new Map(),
      publicHolidaysDatesByCompany: new Map(),
    };
  }

  const leavesDatesByEmployee = new Map<bigint | null, Map<CalendarDate, SandwichLeave>>();
  for (const leave of input.siblingLeaves) {
    // valid_recs = recs.filtered(lambda leave: leave._l10n_in_is_full_day_request()) (:151)
    if (
      !isFullDayRequest({
        requestUnit: leave.requestUnit,
        requestDateFromPeriod: leave.requestDateFromPeriod,
        requestDateToPeriod: leave.requestDateToPeriod,
        numberOfHours: leave.numberOfHours,
        defaultHours: leave.defaultHours,
      })
    ) {
      continue;
    }
    // Odoo would raise on a stored leave without request dates; skip it.
    if (leave.requestDateFrom === null || leave.requestDateTo === null) {
      continue;
    }
    let dates = leavesDatesByEmployee.get(leave.employeeId);
    if (!dates) {
      dates = new Map();
      leavesDatesByEmployee.set(leave.employeeId, dates);
    }
    for (const day of iterateCalendarDays(leave.requestDateFrom, leave.requestDateTo)) {
      dates.set(day, leave);
    }
  }

  return {
    indianLeaves,
    leavesDatesByEmployee,
    publicHolidaysDatesByCompany: groupPublicHolidayDatesByCompany({
      publicHolidays: input.publicHolidays,
      companyTimezones: input.companyTimezones,
      contextTz: input.contextTz,
      userTz: input.userTz,
    }),
  };
}
