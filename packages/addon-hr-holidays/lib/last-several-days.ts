// Pure port of hr.leave's last-several-days compute.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py:1149-1154

import { type CalendarDate, compareCalendarDates } from '@odoo/addon-resource';

export interface LastSeveralDaysInput {
  readonly requestDateFrom: CalendarDate | null;
  readonly requestDateTo: CalendarDate | null;
}

/**
 * `_compute_last_several_days` (hr_leave.py:1149-1154): whether the request
 * spans more than one day. An end before its start (a request half edited) is
 * not several days.
 */
export function computeLastSeveralDays(input: LastSeveralDaysInput): boolean {
  return (
    input.requestDateFrom !== null &&
    input.requestDateTo !== null &&
    compareCalendarDates(input.requestDateTo, input.requestDateFrom) > 0
  );
}
