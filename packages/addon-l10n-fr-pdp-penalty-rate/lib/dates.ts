/**
 * Calendar-date helpers mirroring Odoo's `fields.Date` for this addon.
 *
 * Odoo works with timezone-naive `datetime.date` values. The port uses ISO
 * `YYYY-MM-DD` strings as period keys and `Date` objects at UTC midnight, so
 * results never depend on the host timezone.
 */

export type IsoDate = string;

const DATE_LENGTH = 10;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Convert an ORM date value to a `Date` at UTC midnight.
 *
 * Mirrors `fields.Date.to_date` (`odoo/orm/fields_temporal.py:159-180`):
 * falsy values become null, a date/datetime keeps its date part and a string
 * is read as the first ten characters in `YYYY-MM-DD` format. A JS `Date` is
 * an instant, so its UTC components are the date; Odoo dates carry no zone.
 */
export function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const match = DATE_PATTERN.exec(value.slice(0, DATE_LENGTH));
  if (!match) {
    throw new Error(`Invalid date: ${value}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date: ${value}`);
  }
  return date;
}

/** Serialize a date the way `fields.Date.to_string` does (`YYYY-MM-DD`). */
export function toIsoDate(value: Date): IsoDate {
  const year = String(value.getUTCFullYear()).padStart(4, '0');
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Start (January 1 or July 1) of the semester containing a reference date.
 *
 * Mirrors `res.company._l10n_fr_pdp_get_semester_start`
 * (`l10n_fr_pdp_penalty_rate/models/res_company.py:30-36`): a falsy reference
 * date means today, months 1-6 start on January 1 and months 7-12 on July 1.
 */
export function semesterStart(
  referenceDate?: Date | string | null,
  today: Date | string = new Date(),
): IsoDate {
  const date = toDate(referenceDate || today);
  if (!date) {
    throw new Error('A reference date is required to compute the semester start');
  }
  const month = date.getUTCMonth() + 1;
  const start = new Date(Date.UTC(date.getUTCFullYear(), month <= 6 ? 0 : 6, 1));
  return toIsoDate(start);
}
