// Calendar-day helpers used by the resource ports.
// Dates are ISO 'YYYY-MM-DD' strings naming a real calendar day: Odoo
// fields.Date values are dates without a time or timezone (the repo convention).
// Source: odoo-old/odoo/tools/date_utils.py and Python's datetime.date.

/** A calendar day in ISO form, 'YYYY-MM-DD'. */
export type CalendarDate = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function toUtc(value: CalendarDate): Date {
  const match = DATE_PATTERN.exec(value);
  if (!match)
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  const date = new Date(0);
  // Date.UTC maps years 0..99 to 1900..1999; set the year explicitly.
  date.setUTCFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setUTCHours(0, 0, 0, 0);
  if (formatCalendarDate(date) !== value)
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  return date;
}

/** The 'YYYY-MM-DD' form of a Date's UTC day. */
export function formatCalendarDate(date: Date): CalendarDate {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Python date comparison, which is the lexicographic order of ISO dates. */
export function compareCalendarDates(left: CalendarDate, right: CalendarDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** date + timedelta(days=n). */
export function addCalendarDays(value: CalendarDate, days: number): CalendarDate {
  const date = toUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return formatCalendarDate(date);
}

/** (to - from).days for two dates, as Python's date subtraction. */
export function calendarDaysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/** date.weekday() as Odoo's selection: '0' is Monday, '6' is Sunday. */
export function weekdayOf(value: CalendarDate): string {
  return String((toUtc(value).getUTCDay() + 6) % 7);
}

/** Every day of [from, to], both included, like dateutil's rrule(DAILY, ...). */
export function* iterateCalendarDays(
  from: CalendarDate,
  to: CalendarDate,
): Generator<CalendarDate> {
  for (let day = from; day <= to; day = addCalendarDays(day, 1)) yield day;
}

/** The UTC calendar day of an instant; the default day function of the ports. */
export function utcDayOf(instant: Date): CalendarDate {
  return formatCalendarDate(instant);
}

/** The instant at 00:00 UTC of a calendar day; the default day start. */
export function utcStartOfDay(day: CalendarDate): Date {
  return toUtc(day);
}
