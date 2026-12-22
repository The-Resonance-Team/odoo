// Pure port of the date formatting the e-invoice payload uses.
// Source: odoo-old/addons/l10n_in_edi/models/account_move.py:679-683,721-726
// and l10n_in/models/account_invoice.py (Odoo 20 @ 67611077d3ee).

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * `date.strftime("%d/%m/%Y")`, guarded by `date and ...` in Odoo: null for an
 * unset date. Odoo dates are date-only values; a Date object is read in UTC and
 * a 'YYYY-MM-DD' string is read as written, so no timezone can shift the day.
 * An unparsable value throws RangeError like a bad `datetime` would.
 */
export function documentDateString(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new RangeError('invalid date');
    return `${twoDigits(value.getUTCDate())}/${twoDigits(value.getUTCMonth() + 1)}/${value.getUTCFullYear()}`;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new RangeError(`invalid date: ${value}`);
  return `${twoDigits(parsed.getUTCDate())}/${twoDigits(parsed.getUTCMonth() + 1)}/${parsed.getUTCFullYear()}`;
}
