// Naive-UTC date arithmetic for the website_blog port.
// Source: odoo-old/odoo/orm/utils.py READ_GROUP_TIME_GRANULARITY (month is
// dateutil.relativedelta(months=1)) and odoo/tools/date_utils.py.
// The repo convention: Odoo naive datetimes are Date values whose UTC fields
// carry the wall clock.

const SERVER_DATETIME_FORMAT = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

/**
 * relativedelta(months=n): the month count is normalized into years and the
 * day is clamped to the target month length (2024-01-31 + 1 month is
 * 2024-02-29), keeping the time.
 */
export function addMonthsClamped(value: Date, months: number): Date {
  const total = value.getUTCFullYear() * 12 + value.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(value.getUTCDate(), daysInMonth(year, month + 1));
  const result = new Date(0);
  result.setUTCFullYear(year, month, day);
  result.setUTCHours(
    value.getUTCHours(),
    value.getUTCMinutes(),
    value.getUTCSeconds(),
    value.getUTCMilliseconds(),
  );
  return result;
}

/** Odoo's DEFAULT_SERVER_DATETIME_FORMAT ('%Y-%m-%d %H:%M:%S') from UTC fields. */
export function formatServerDatetime(value: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  const date = `${pad(value.getUTCFullYear(), 4)}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  const time = `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
  return `${date} ${time}`;
}

/**
 * website.mixins._to_iso_datetime: ISO 8601 at seconds precision in UTC,
 * '2024-01-31T10:20:30+00:00' (a naive datetime is UTC in the port).
 */
export function formatIsoDatetime(value: Date): string {
  return `${formatServerDatetime(value).replace(' ', 'T')}+00:00`;
}

/** fields.Date.to_string: the UTC calendar date as 'YYYY-MM-DD'. */
export function formatDate(value: Date): string {
  return formatServerDatetime(value).slice(0, 10);
}

/** fields.Datetime.to_datetime for a 'YYYY-MM-DD HH:MM:SS' server string. */
export function parseServerDatetime(value: string): Date | null {
  const match = SERVER_DATETIME_FORMAT.exec(value);
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute, second] = match;
  const result = new Date(0);
  result.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  result.setUTCHours(Number(hour), Number(minute), Number(second), 0);
  return result;
}
