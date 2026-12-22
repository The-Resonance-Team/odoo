/**
 * Asia/Riyadh wall-clock helpers reproduced with Intl, no date dependency.
 *
 * Odoo reads the zone through zoneinfo (l10n_sa/models/account_move.py:11-12,
 * :88-101) and formats with babel (odoo/tools/format_datetime). Asia/Riyadh has
 * a fixed UTC+3 offset with no daylight saving, but the conversion here still
 * resolves the offset for the instant instead of hard-coding it.
 */
export const RIYADH_TIME_ZONE = 'Asia/Riyadh';

export interface WallTime {
  readonly year: number;
  /** 1-12. */
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

const partsFormatter = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

/** The wall-clock fields of an instant in `timeZone`. */
export function wallTimeInTimeZone(instant: Date, timeZone: string = RIYADH_TIME_ZONE): WallTime {
  const parts = partsFormatter(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** The instant at which `timeZone` shows the given wall-clock time. */
export function instantFromWallTime(wall: WallTime, timeZone: string = RIYADH_TIME_ZONE): Date {
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const shown = wallTimeInTimeZone(new Date(asUtc), timeZone);
  const shownAsUtc = Date.UTC(
    shown.year,
    shown.month - 1,
    shown.day,
    shown.hour,
    shown.minute,
    shown.second,
  );
  const offsetMs = shownAsUtc - asUtc;
  return new Date(asUtc - offsetMs);
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/**
 * Odoo's babel pattern `Y-MM-dd<separator>HH:mm:ss` for an instant in Riyadh.
 * The QR uses separator 'T' (l10n_sa/models/zatca_mixin.py:51) and the invoice
 * display uses the default ' ' with '\n' (account_move.py:80-82).
 */
export function formatRiyadhDateTime(
  instant: Date,
  separator = ' ',
  timeZone: string = RIYADH_TIME_ZONE,
): string {
  const wall = wallTimeInTimeZone(instant, timeZone);
  return `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}${separator}${pad(wall.hour)}:${pad(wall.minute)}:${pad(wall.second)}`;
}
