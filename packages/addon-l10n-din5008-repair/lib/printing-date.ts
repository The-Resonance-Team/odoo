// Pure port of the l10n_din5008_printing_date default.
//
// Source: odoo-old/addons/l10n_din5008_repair/models/repair.py:6 (Odoo 20):
// `fields.Date(default=fields.Date.context_today, store=False)`.
// fields.Date.context_today depends on the user timezone, so the caller
// passes the already-converted day (the same convention as the other ports).

import { parseCalendarDate, type CalendarDate } from './calendar-date';

/**
 * The default of the printing date: the current day in the user timezone,
 * which is the caller's input here. The date is validated so a malformed
 * value fails here instead of in the report.
 */
export function printingDateDefault(today: CalendarDate): CalendarDate {
  parseCalendarDate(today);
  return today;
}
