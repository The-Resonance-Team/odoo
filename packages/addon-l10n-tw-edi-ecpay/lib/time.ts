/**
 * ECPay date/time conversions.
 *
 * Odoo reads naive datetimes as Asia/Taipei wall time when talking to ECPay
 * and as UTC when reading its own stored datetimes. Both helpers keep that
 * split: `transferTime` goes Taipei wall time -> UTC, `convertUtcTimeToTwTime`
 * goes UTC instant -> Taipei calendar date.
 */

const TAIPEI = 'Asia/Taipei';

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

function wallTimeMs(parts: WallParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function zoneOffsetMs(zone: string, utcMs: number): number {
  return wallTimeMs(wallPartsIn(zone, utcMs)) - utcMs;
}

function zonedWallTimeToUtcMs(zone: string, parts: WallParts): number {
  const asUtc = wallTimeMs(parts);
  // Two passes settle the offset on a DST boundary.
  let offset = zoneOffsetMs(zone, asUtc);
  offset = zoneOffsetMs(zone, asUtc - offset);
  return asUtc - offset;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * l10n_tw_edi_ecpay/utils.py:21-24 `transfer_time`.
 *
 * Parses `"%Y-%m-%d %H:%M:%S"` as Asia/Taipei wall time and returns the same
 * format in UTC. An unparsable value throws like Python's `strptime`.
 */
export function transferTime(timeBefore: string): string {
  // Python's strptime accepts unpadded fields; the output is always padded.
  const match = /^(\d{1,4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{1,2}):(\d{1,2})$/.exec(timeBefore);
  if (!match) {
    throw new Error(`time data '${timeBefore}' does not match format '%Y-%m-%d %H:%M:%S'`);
  }
  const parts: WallParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6]),
  };
  const check = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second),
  );
  if (
    check.getUTCFullYear() !== parts.year ||
    check.getUTCMonth() !== parts.month - 1 ||
    check.getUTCDate() !== parts.day ||
    check.getUTCHours() !== parts.hour ||
    check.getUTCMinutes() !== parts.minute ||
    check.getUTCSeconds() !== parts.second
  ) {
    throw new Error(`time data '${timeBefore}' does not match format '%Y-%m-%d %H:%M:%S'`);
  }
  const utc = new Date(zonedWallTimeToUtcMs(TAIPEI, parts));
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())} ${pad(utc.getUTCHours())}:${pad(utc.getUTCMinutes())}:${pad(utc.getUTCSeconds())}`;
}

/**
 * l10n_tw_edi_ecpay/utils.py:27-34 `convert_utc_time_to_tw_time`, with Odoo's
 * `localized` (odoo/tools/date_utils.py:103-105) folded in: a `Date` is always
 * an instant, so the naive-datetime case becomes `new Date(Date.UTC(...))` at
 * the call site. Returns the Taipei calendar date as `"YYYY-MM-DD"`.
 */
export function convertUtcTimeToTwTime(utcDatetime: Date): string {
  const parts = wallPartsIn(TAIPEI, utcDatetime.getTime());
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}
