// Pure port of the date handling in l10n_in_ewaybill.
// Sources: models/l10n_in_ewaybill.py:571-587,658 and
// odoo/orm/fields_temporal.py:141-154 (Odoo 20 @ 67611077d3ee).

const KOLKATA_TIME_ZONE = 'Asia/Kolkata';

const kolkataFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: KOLKATA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Odoo datetimes are naive UTC strings. A Date is already an instant. A bare
 * date is midnight UTC, matching the ORM converting a Date into a Datetime.
 */
function parseOdooTimestamp(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value;
  let iso: string;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    iso = `${value}T00:00:00Z`;
  } else if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(value)) {
    iso = value;
  } else {
    iso = `${value.replace(' ', 'T')}Z`;
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) throw new RangeError(`invalid timestamp: ${value}`);
  return parsed;
}

function kolkataDate(instant: Date): { year: number; month: number; day: number } {
  const parts = kolkataFormatter.formatToParts(instant);
  const part = (type: string) =>
    Number.parseInt(parts.find((item) => item.type === type)?.value ?? '', 10);
  return { year: part('year'), month: part('month'), day: part('day') };
}

/**
 * `fields.Date.context_today(self.with_context(tz='Asia/Kolkata'), self.document_date)`
 * (fields_temporal.py:141-154) followed by `strftime("%d/%m/%Y")`
 * (l10n_in_ewaybill.py:658): the timestamp is naive UTC, shown in Kolkata
 * (UTC+05:30), then formatted DD/MM/YYYY. An empty timestamp means "now".
 */
export function documentDateString(
  timestamp: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  const { year, month, day } = kolkataDate(parseOdooTimestamp(timestamp) ?? now);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/**
 * `_convert_str_datetime_to_date` (l10n_in_ewaybill.py:571-587): parse the
 * first ten characters as DD/MM/YYYY or YYYY-MM-DD and return YYYY-MM-DD.
 * An empty value or unrecognized format returns null (Odoo logs and returns
 * False); an impossible calendar date throws RangeError like
 * `datetime.strptime`'s ValueError.
 */
export function convertStrDatetimeToDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const strDate = value.slice(0, 10);
  let year: number;
  let month: number;
  let day: number;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(strDate)) {
    const [d, m, y] = strDate.split('/').map((part) => Number.parseInt(part, 10));
    day = d;
    month = m;
    year = y;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(strDate)) {
    const [y, m, d] = strDate.split('-').map((part) => Number.parseInt(part, 10));
    year = y;
    month = m;
    day = d;
  } else {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new RangeError(`invalid date: ${value}`);
  }
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/**
 * `transportation_doc_date.strftime("%d/%m/%Y")`
 * (l10n_in_ewaybill.py:696): a date value formatted DD/MM/YYYY; null
 * stays null so the transportation payload drops the key.
 */
export function transportDocDateString(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  let year: string;
  let month: string;
  let day: string;
  if (value instanceof Date) {
    year = String(value.getUTCFullYear());
    month = pad2(value.getUTCMonth() + 1);
    day = pad2(value.getUTCDate());
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) throw new RangeError(`invalid date: ${value}`);
    [, year, month, day] = match;
  }
  return `${day}/${month}/${year}`;
}
