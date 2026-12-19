// Calendar-date and naive-datetime arithmetic for the data_recycle ports.
// Source: dateutil.relativedelta semantics as used by
// odoo-old/addons/data_recycle/models/data_recycle_model.py (pinned
// 67611077d3ee):
//   _recycle_records           :136-137  now - relativedelta(**{unit: delta})
//   _notify_records_to_recycle :189-197  last_notification + delta < now
//   _send_notification         :203      Date.today() - delta
// Dates are 'YYYY-MM-DD' strings naming a calendar day; naive datetimes are
// Date values whose UTC fields are the wall clock (the repo convention).

export type CalendarDate = string;

export type RelativedeltaUnit = 'days' | 'weeks' | 'months' | 'years';

/** The subset of dateutil.relativedelta used by data_recycle. */
export interface Relativedelta {
  readonly days?: number;
  readonly weeks?: number;
  readonly months?: number;
  readonly years?: number;
}

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** calendar.monthrange(year, month)[1], with the Gregorian leap-year rule. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  const length = MONTH_LENGTHS[month - 1];
  if (length === undefined) {
    throw new Error(`invalid month ${month}`);
  }
  return length;
}

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Parse 'YYYY-MM-DD' into its parts, rejecting impossible days. */
export function parseCalendarDate(value: CalendarDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}; expected YYYY-MM-DD`);
  }
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  ) {
    throw new Error(`invalid calendar date ${JSON.stringify(value)}`);
  }
  return parts;
}

export function makeCalendarDate(year: number, month: number, day: number): CalendarDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The UTC calendar day of a naive datetime, as 'YYYY-MM-DD'. */
export function formatCalendarDate(value: Date): CalendarDate {
  return makeCalendarDate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

/** fields.Datetime.to_string: 'YYYY-MM-DD HH:MM:SS' in UTC. */
export function formatNaiveDateTime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${formatCalendarDate(value)} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

// relativedelta applies years and months first, clamping the day to the target
// month, then adds days and weeks as a timedelta (dateutil _add).
function shift(value: Date, delta: Relativedelta): Date {
  const result = new Date(value.getTime());
  const months = (delta.years ?? 0) * 12 + (delta.months ?? 0);
  if (months !== 0) {
    const total = result.getUTCFullYear() * 12 + result.getUTCMonth() + months;
    const year = Math.floor(total / 12);
    const month = ((total % 12) + 12) % 12;
    const day = Math.min(result.getUTCDate(), daysInMonth(year, month + 1));
    result.setUTCDate(1);
    result.setUTCFullYear(year, month, day);
  }
  const days = (delta.days ?? 0) + (delta.weeks ?? 0) * 7;
  if (days !== 0) {
    result.setUTCDate(result.getUTCDate() + days);
  }
  return result;
}

/** date + relativedelta: years/months first with day clamping, then days/weeks. */
export function shiftCalendarDate(value: CalendarDate, delta: Relativedelta): CalendarDate {
  const { year, month, day } = parseCalendarDate(value);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return formatCalendarDate(shift(date, delta));
}

/** datetime + relativedelta, keeping the time of day. */
export function shiftNaiveDateTime(value: Date, delta: Relativedelta): Date {
  return shift(value, delta);
}

/** The same delta with every component negated, for subtraction. */
export function negateRelativedelta(delta: Relativedelta): Relativedelta {
  return {
    days: -(delta.days ?? 0),
    weeks: -(delta.weeks ?? 0),
    months: -(delta.months ?? 0),
    years: -(delta.years ?? 0),
  };
}
