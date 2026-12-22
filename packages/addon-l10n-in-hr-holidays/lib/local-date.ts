// The local calendar day of a naive UTC instant.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:129-130
//   _to_local_date: datetime.replace(tzinfo=UTC).astimezone(ZoneInfo(tz)).date()
// (pinned 67611077d3ee).

import type { CalendarDate } from './types';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * The calendar day `instant` reads as in `timeZone`: Odoo's
 * `datetime.replace(tzinfo=UTC).astimezone(tz).date()`. The instant is a naive
 * UTC datetime carried as a Date, and the zone's DST rules come from Intl.
 */
export function localDateAt(instant: Date, timeZone: string): CalendarDate {
  const parts: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }
  return `${(parts.year ?? '0000').padStart(4, '0')}-${(parts.month ?? '01').padStart(2, '0')}-${(parts.day ?? '01').padStart(2, '0')}`;
}
