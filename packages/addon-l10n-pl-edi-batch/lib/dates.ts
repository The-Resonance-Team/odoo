// KSeF date arithmetic, ported from Odoo 20's l10n_pl_edi_batch.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   ksef_midnight (:58-64)
//   ksef_datetime_to_utc (:67-68)
//   exp_backoff_delay (:71-73)
//
// Odoo datetimes are naive: a `Date` here carries the naive value in its UTC
// fields, as the rest of this port does.

const KSEF_TIME_ZONE = 'Europe/Warsaw';
const MS_PER_DAY = 86_400_000;

/** The offset of `timeZone` at `date`, in milliseconds east of UTC. */
function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour === 24 ? 0 : values.hour,
    values.minute,
    values.second,
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * ksef_midnight (batch_download.py:58-64): midnight of `day` in Polish time,
 * returned as a UTC naive datetime (Odoo stores datetimes in UTC).
 * Only the UTC calendar date of `day` is read, mirroring an Odoo Date.
 */
export function ksefMidnight(day: Date): Date {
  const localMidnightAsUtc = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
  const firstOffset = timeZoneOffsetMs(new Date(localMidnightAsUtc), KSEF_TIME_ZONE);
  let utc = localMidnightAsUtc - firstOffset;
  const secondOffset = timeZoneOffsetMs(new Date(utc), KSEF_TIME_ZONE);
  if (secondOffset !== firstOffset) {
    utc = localMidnightAsUtc - secondOffset;
  }
  return new Date(utc);
}

const DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/**
 * ksef_datetime_to_utc (batch_download.py:67-68): parse a KSeF datetime and
 * express it in UTC, without timezone.
 *
 * dateutil.parse accepts far more shapes than this ISO parser; KSeF sends ISO
 * 8601 with an offset. A value without an offset is read as UTC here, while
 * Python's naive astimezone would read it in the server's local zone: that
 * difference is recorded in the ledger.
 */
export function ksefDatetimeToUtc(value: string): Date {
  const match = DATETIME_PATTERN.exec(value.trim());
  if (!match) {
    throw new Error(`Unparsable KSeF datetime: ${value}`);
  }
  const [, year, month, day, hour = '0', minute = '0', second = '0', fraction = '0', zone] = match;
  const milliseconds = Number(fraction.padEnd(3, '0').slice(0, 3));
  let time = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    milliseconds,
  );
  if (zone && zone !== 'Z') {
    const sign = zone.startsWith('-') ? -1 : 1;
    const digits = zone.slice(1).replace(':', '');
    const offsetMinutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4));
    time -= sign * offsetMinutes * 60_000;
  }
  return new Date(time);
}

/**
 * exp_backoff_delay (batch_download.py:71-73): `baseDelay` seconds doubled at
 * each retry, in milliseconds. Odoo returns a timedelta.
 */
export function expBackoffDelay(retryCount: number, baseDelay = 10): number {
  return baseDelay * 1000 * 2 ** retryCount;
}

/** A day shift on an Odoo Date, in UTC. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** The date alone, at UTC midnight, as an Odoo Date is stored. */
export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
