// Local wall clock of a UTC instant, the pure replacement of Odoo's
// `dt.replace(tzinfo=UTC).astimezone(tz).replace(tzinfo=None)`.
// Source: odoo-old/addons/hr_holidays/models/hr_time_rule.py:82-84 (pinned
// 67611077d3ee). The timezone database is the runtime's IANA data, as
// zoneinfo is Python's; a missing timezone falls back to UTC here, while
// hr.employee._get_tz is the caller's.

import type { CalendarDate } from '@odoo/addon-resource';

export interface LocalDateTime {
  /** The local calendar day. */
  readonly date: CalendarDate;
  readonly hour: number;
  readonly minute: number;
}

/**
 * The wall clock of `instant` in `timeZone` (an IANA name).
 * Seconds are dropped: Odoo only reads hour and minute here.
 */
export function localDateTime(instant: Date, timeZone?: string | null): LocalDateTime {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  for (const part of formatter.formatToParts(instant)) {
    if (part.type === 'year') {
      year = Number(part.value);
    } else if (part.type === 'month') {
      month = Number(part.value);
    } else if (part.type === 'day') {
      day = Number(part.value);
    } else if (part.type === 'hour') {
      hour = Number(part.value) % 24;
    } else if (part.type === 'minute') {
      minute = Number(part.value);
    }
  }
  return {
    date: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    hour,
    minute,
  };
}
