// Pure date arithmetic of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_add_working_days (:49-74)
//   _l10n_pl_edi_get_offline_deadline (:76-77)
//   _l10n_pl_edi_parse_latarnia_datetime (:80-86)
//   _l10n_pl_edi_get_warsaw_date (:89-90)

/** A calendar date, as Python's datetime.date. */
export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const MS_PER_DAY = 86_400_000;

function utcDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new TypeError(`Invalid date ${value}, expected YYYY-MM-DD.`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function civilIsoDate(value: CivilDate): string {
  return `${String(value.year).padStart(4, '0')}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
}

function addDays(value: CivilDate, days: number): CivilDate {
  const date = new Date(Date.UTC(value.year, value.month - 1, value.day) + days * MS_PER_DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/**
 * dateutil.easter(year) as called by get_holidays (account_move.py:51): the
 * Gregorian Easter Sunday, computed with the anonymous Gregorian algorithm.
 */
export function easterSunday(year: number): CivilDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

/**
 * get_holidays (account_move.py:50-62): the ten fixed Polish holidays plus
 * Easter Monday (Easter + 1 day) and Corpus Christi (Easter + 60 days), as ISO
 * YYYY-MM-DD keys.
 */
export function polishHolidays(year: number): ReadonlySet<string> {
  const easter = easterSunday(year);
  const fixed: readonly (readonly [number, number])[] = [
    [1, 1],
    [1, 6],
    [5, 1],
    [5, 3],
    [8, 15],
    [11, 1],
    [11, 11],
    [12, 24],
    [12, 25],
    [12, 26],
  ];
  const holidays = fixed.map(([month, day]) => civilIsoDate({ year, month, day }));
  holidays.push(civilIsoDate(addDays(easter, 1)), civilIsoDate(addDays(easter, 60)));
  return new Set(holidays);
}

/**
 * _l10n_pl_edi_add_working_days (account_move.py:49-74): add working days to an
 * ISO date, skipping weekends and Polish holidays, recomputing the holidays
 * when the walk crosses a year. Odoo assumes a non-negative count.
 */
export function addWorkingDays(startDate: string, workingDays: number): string {
  if (!Number.isInteger(workingDays) || workingDays < 0) {
    throw new RangeError('workingDays must be a non-negative integer.');
  }
  let deadline = utcDate(startDate);
  let holidayYear = deadline.getUTCFullYear();
  let holidays = polishHolidays(holidayYear);
  let remaining = workingDays;
  while (remaining > 0) {
    deadline = new Date(deadline.getTime() + MS_PER_DAY);
    const year = deadline.getUTCFullYear();
    if (year !== holidayYear) {
      holidayYear = year;
      holidays = polishHolidays(year);
    }
    const weekday = deadline.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !holidays.has(isoDate(deadline))) {
      remaining -= 1;
    }
  }
  return isoDate(deadline);
}

/**
 * _l10n_pl_edi_get_offline_deadline (account_move.py:76-77): the statutory
 * Offline24 submission deadline is one working day after the invoice date.
 */
export function offlineDeadline(invoiceDate: string): string {
  return addWorkingDays(invoiceDate, 1);
}

/**
 * _l10n_pl_edi_parse_latarnia_datetime (account_move.py:80-86): parse a
 * Latarnia ISO datetime and normalize it to UTC. Odoo returns a naive UTC
 * datetime; this port returns the equivalent Date instant. A missing, empty or
 * unparseable value yields null like Odoo's False.
 *
 * Odoo's isoparse gives a naive datetime for an offset-less value and
 * astimezone interprets it as server-local time; this port treats it as UTC,
 * which is Odoo's storage convention for datetimes.
 */
export function parseLatarniaDatetime(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const hasTime = /T|\s\d{2}:\d{2}/.test(trimmed);
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = new Date(hasTime && !hasZone ? `${trimmed}Z` : trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const WARSAW_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * _l10n_pl_edi_get_warsaw_date (account_move.py:89-90): the Europe/Warsaw
 * calendar date of a UTC datetime, returned as ISO YYYY-MM-DD so that dates
 * compare like Odoo's date objects.
 */
export function warsawDate(value: Date): string {
  const parts = WARSAW_FORMAT.formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
