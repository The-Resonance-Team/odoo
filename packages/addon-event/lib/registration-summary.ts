// Pure port of the date-closed-today decision of the event.registration
// summary.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee): _get_registration_summary :497-522, the date comparison at
// :500-505. The rest of the summary reads display names and formats dates
// through the ORM and locale, and stays with the caller.

export interface DateClosedTodayValues {
  readonly dateClosed: Date | null;
  /** `fields.Datetime.now()`. */
  readonly now: Date;
  /** `event_id.date_tz`; a missing timezone is treated as UTC. */
  readonly timeZone: string | null;
}

function calendarDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string): string => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * `_get_registration_summary` (:500-505): true when the close date falls on
 * the same calendar day as now in the event timezone. Odoo builds
 * `ZoneInfo(date_tz)` and would fail on a missing timezone; the port treats it
 * as UTC.
 */
export function computeIsDateClosedToday(values: DateClosedTodayValues): boolean {
  if (!values.dateClosed) {
    return false;
  }
  const timeZone = values.timeZone || 'UTC';
  return calendarDate(values.now, timeZone) === calendarDate(values.dateClosed, timeZone);
}
