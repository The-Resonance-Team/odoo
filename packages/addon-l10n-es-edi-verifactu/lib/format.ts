// Pure formatting helpers of the Veri*Factu document.
import { roundCurrency } from '@odoo/pkg-currency';
import { floatRepr } from '@odoo/pkg-tax';

const pad2 = (value: number): string => String(value).padStart(2, '0');

function dateParts(date: Date | string): [number, number, number] {
  if (typeof date === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    if (!match) throw new Error(`Unsupported date string: ${date}`);
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  // Odoo dates are naive calendar dates; a JS Date is an instant, read in UTC.
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
}

/**
 * `_format_date_type` (verifactu_document.py:552-557): the XSD `fecha` type, `DD-MM-YYYY`.
 * Falsy input stays null.
 */
export function formatDateType(date: Date | string | null | undefined): string | null {
  if (!date) return null;
  const [year, month, day] = dateParts(date);
  return `${pad2(day)}-${pad2(month)}-${year}`;
}

/**
 * `_round_format_number_2` (verifactu_document.py:559-567): `float_round` to two digits then
 * `float_repr` at two digits, for the XSD `ImporteSgn12.2Type` / `Tipo2.2Type` types.
 * Null stays null. The rounding itself is pkg-currency's port of Odoo `float_round`
 * (odoo/tools/float_utils.py) and the representation is pkg-tax's port of `float_repr`.
 */
export function roundFormatNumber2(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return floatRepr(roundCurrency(value, 0.01), 2);
}

/**
 * `remove_None_and_False` inside `_render_vals` (verifactu_document.py:570-583): drops
 * `None`/`False` entries recursively, keeping `0` and the empty string. `undefined` is the
 * TypeScript spelling of a missing `None`, so it is dropped too.
 */
export function removeNoneAndFalse<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => removeNoneAndFalse(item)) as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== null && entry !== undefined && entry !== false) {
        result[key] = removeNoneAndFalse(entry);
      }
    }
    return result as T;
  }
  return value;
}

/**
 * `fields.Datetime.now(ZoneInfo('Europe/Madrid')).astimezone(...).isoformat()`
 * (verifactu_document.py:596-598): the wall clock in `timeZone` as an ISO 8601 string with
 * offset, microseconds included only when non-zero like Python's `datetime.isoformat`.
 * The clock is the caller's; this only formats an instant.
 */
export function isoDateTimeWithOffset(date: Date, timeZone = 'Europe/Madrid'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'longOffset',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  const offsetName = part('timeZoneName');
  const offset = offsetName === 'GMT' ? '+00:00' : offsetName.replace('GMT', '');
  const milliseconds = date.getMilliseconds();
  const microseconds = milliseconds === 0 ? '' : `.${String(milliseconds * 1000).padStart(6, '0')}`;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}${microseconds}${offset}`;
}
