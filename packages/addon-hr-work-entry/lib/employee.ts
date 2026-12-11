// Pure port of the date handling of Odoo 20 hr.employee.generate_work_entries.
// Source: odoo-old/addons/hr_work_entry/models/hr_employee.py:13-33 (pinned
// 67611077d3ee). The version search and the work entry generation on
// hr.version are other slices; this port only decides which versions the
// caller passes on.

import type { CalendarDate } from '@odoo/addon-resource';

/** A date, a naive datetime or a string; Odoo's fields.Date.to_date accepts all. */
export type DateLike = CalendarDate | Date | string;

const DATE_PREFIX = /^(\d{4}-\d{2}-\d{2})/;

/**
 * `fields.Date.to_date` (odoo/orm/fields_temporal.py:158-177): a falsy value
 * is None, a date is kept, a datetime loses its time, a string is cut to its
 * first 10 characters and parsed as YYYY-MM-DD.
 */
export function toDate(value: DateLike | null | undefined): CalendarDate | null {
  if (value == null || value === '') {
    return null;
  }
  if (typeof value === 'string') {
    const match = DATE_PREFIX.exec(value);
    if (!match) {
      throw new Error(`invalid date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
    }
    return match[1];
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return value;
}

export interface GenerateWorkEntryDates {
  readonly dateStart: CalendarDate;
  readonly dateStop: CalendarDate;
}

/**
 * `generate_work_entries` (hr_employee.py:13-33): the period is converted to
 * dates first; then every employee (or all employees when called on an empty
 * recordset) with contract days in the period is selected and its versions
 * generate the entries. The port returns the normalized period and whether
 * the caller selects all employees; the version selection and generation are
 * the caller's (addon-hr version helpers, hr.version slice).
 */
export function planGenerateWorkEntries(
  dateStart: DateLike | null | undefined,
  dateStop: DateLike | null | undefined,
  employeeCount: number,
): GenerateWorkEntryDates & { readonly selectAllEmployees: boolean } {
  const start = toDate(dateStart);
  const stop = toDate(dateStop);
  if (start == null || stop == null) {
    throw new Error('generate_work_entries needs a start and a stop date');
  }
  return { dateStart: start, dateStop: stop, selectAllEmployees: employeeCount === 0 };
}
