/**
 * Odoo date/time conversions used by the ECPay POS mappings.
 *
 * `transferTime` is l10n_tw_edi_ecpay/utils.py:21-24 `transfer_time`, which
 * pos_order.py:11 imports; `formatTaipeiDateTime` is the Asia/Taipei
 * strftime of receipt/pos_order_receipt.py:39-45. Both treat a naive value as
 * Asia/Taipei wall time, matching Odoo's `localized` on a naive datetime.
 */

const TAIPEI = 'Asia/Taipei';

/** The fields of a parsed "%Y-%m-%d %H:%M:%S" value. */
export interface OdooDateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[month - 1] ?? 0;
}

/**
 * Python `datetime.strptime(value, "%Y-%m-%d %H:%M:%S")`: the format must
 * match the whole string, numeric fields may be unpadded, and an impossible
 * calendar value is an error. The message mirrors the Python ValueError.
 */
export function parseOdooDateTime(value: string): OdooDateTimeParts {
  const match = /^(\d{1,4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{1,2}):(\d{1,2})$/.exec(value);
  const invalid = (): never => {
    throw new Error(`time data '${value}' does not match format '%Y-%m-%d %H:%M:%S'`);
  };
  if (!match) {
    invalid();
  }
  const [, year, month, day, hour, minute, second] = match as RegExpExecArray;
  const parts: OdooDateTimeParts = {
    year: Number(year),
    month: Number(month),
    day: Number(day),
    hour: Number(hour),
    minute: Number(minute),
    second: Number(second),
  };
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month) ||
    parts.hour > 23 ||
    parts.minute > 59 ||
    parts.second > 59
  ) {
    invalid();
  }
  return parts;
}

interface WallParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

function wallPartsIn(zone: string, utcMs: number): WallParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const get = (type: string): number => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    // Some ICU versions render midnight as hour 24 with hour12: false.
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

function utcMsFromParts(parts: OdooDateTimeParts): number {
  // setUTCFullYear keeps years below 100 literal (Date.UTC adds 1900).
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, 0);
  return date.getTime();
}

function zoneOffsetMs(zone: string, utcMs: number): number {
  return utcMsFromParts(wallPartsIn(zone, utcMs)) - utcMs;
}

function zonedWallTimeToUtcMs(zone: string, parts: OdooDateTimeParts): number {
  const asUtc = utcMsFromParts(parts);
  // Two passes settle the offset on a DST boundary.
  let offset = zoneOffsetMs(zone, asUtc);
  offset = zoneOffsetMs(zone, asUtc - offset);
  return asUtc - offset;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/**
 * l10n_tw_edi_ecpay/utils.py:21-24 `transfer_time`: parses the ECPay string
 * as Asia/Taipei wall time and returns the same format in UTC. An
 * unparsable value throws like Python's `strptime`.
 */
export function transferTime(timeBefore: string): string {
  const utc = new Date(zonedWallTimeToUtcMs(TAIPEI, parseOdooDateTime(timeBefore)));
  return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())} ${pad(utc.getUTCHours())}:${pad(utc.getUTCMinutes())}:${pad(utc.getUTCSeconds())}`;
}

/**
 * receipt/pos_order_receipt.py:39-45: `localized(date).astimezone(
 * Asia/Taipei).strftime("%Y-%m-%d %H:%M:%S")`. A Date is an instant, so the
 * naive-datetime branch of `localized` is the caller's `new Date(...)`.
 */
export function formatTaipeiDateTime(date: Date): string {
  const parts = wallPartsIn(TAIPEI, date.getTime());
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}
