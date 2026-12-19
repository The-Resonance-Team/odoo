// UTC date arithmetic on ISO date strings ('YYYY-MM-DD'), reproducing the
// Python `date` and `dateutil.relativedelta` operations of the gamification
// addon. `relativedelta` clamps a month or year step to the target month's
// last day (January 31 + 1 month is February 28).
// Source: odoo-old/addons/gamification/models/gamification_challenge.py:20-53,
//   gamification_karma_tracking.py:71-79, gamification_badge.py:118-141.

/** An ISO date string, `YYYY-MM-DD`. */
export type DateString = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parts(value: DateString): DateParts {
  const match = ISO_DATE.exec(value);
  if (!match) {
    throw new Error(`invalid ISO date: ${value}`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function utc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Format a UTC instant as `YYYY-MM-DD`. */
export function formatDate(value: Date): DateString {
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

/** The first ten characters of an Odoo date or datetime string. */
export function datePart(value: string): DateString {
  return value.slice(0, 10);
}

/** `date + timedelta(days=days)`. */
export function addDays(value: DateString, days: number): DateString {
  const { year, month, day } = parts(value);
  return formatDate(utc(year, month, day + days));
}

/** The number of days in a month (1-based month). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** `date + relativedelta(months=months)`, clamping the day to the target month. */
export function addMonths(value: DateString, months: number): DateString {
  const { year, month, day } = parts(value);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total - targetYear * 12 + 1;
  return formatDate(
    utc(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth))),
  );
}

/** `date + relativedelta(years=years)`, clamping February 29 to February 28. */
export function addYears(value: DateString, years: number): DateString {
  return addMonths(value, years * 12);
}

/** `date.replace(day=1)`. */
export function firstDayOfMonth(value: DateString): DateString {
  const { year, month } = parts(value);
  return formatDate(utc(year, month, 1));
}

/** The last day of the month of `value`. */
export function lastDayOfMonth(value: DateString): DateString {
  const { year, month } = parts(value);
  return formatDate(utc(year, month, daysInMonth(year, month)));
}

/** `date + relativedelta(weekday=MO(-1))`: the Monday of the current week. */
export function mondayOfWeek(value: DateString): DateString {
  const { year, month, day } = parts(value);
  const date = utc(year, month, day);
  const offset = (date.getUTCDay() + 6) % 7;
  return formatDate(utc(year, month, day - offset));
}

/** `date - timedelta(days=1)`. */
export function yesterday(value: DateString): DateString {
  return addDays(value, -1);
}

/** `(to - from).days` for two date strings. */
export function daysBetween(from: DateString, to: DateString): number {
  const a = parts(from);
  const b = parts(to);
  return Math.round(
    (utc(b.year, b.month, b.day).getTime() - utc(a.year, a.month, a.day).getTime()) / 86_400_000,
  );
}

/** `fields.Datetime.to_string(date)`: an ISO date at midnight, with time. */
export function toDatetimeString(value: DateString): string {
  return `${datePart(value)} 00:00:00`;
}
