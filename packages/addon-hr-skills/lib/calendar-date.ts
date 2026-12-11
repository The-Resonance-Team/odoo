// Calendar-date helpers for the skill mixin ports. Odoo fields.Date values are
// days without a time or timezone, written 'YYYY-MM-DD'; their Python order is
// the lexicographic order of that form.
// addon-hr defines the same helpers but exports only the CalendarDate type, so
// this package keeps its own small copy instead of importing a private module.

import type { CalendarDate } from '@odoo/addon-hr';

/** Python date.max, used where an open end is compared as a bound. */
export const DATE_MAX: CalendarDate = '9999-12-31';

/** date + relativedelta(days=n). */
export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = new Date(Date.UTC(2000, 0, 1));
  const [year, month, day] = value.split('-').map(Number);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCDate(date.getUTCDate() + days);
  const resultYear = String(date.getUTCFullYear()).padStart(4, '0');
  const resultMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
  const resultDay = String(date.getUTCDate()).padStart(2, '0');
  return `${resultYear}-${resultMonth}-${resultDay}`;
}
