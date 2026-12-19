// Pure ports of the Google event id computation for calendar events.
// Source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _compute_google_id :32-43
// and odoo-old/addons/google_calendar/models/calendar_recurrence_rule.py
//   _get_event_google_id :52-65 (pinned 67611077d3ee).
// The ORM compute/store wiring stays in the caller.

import type { CalendarDate } from '@odoo/addon-mail';

import { formatCompactIso, formatDate } from './datetime';

export interface EventGoogleIdInput {
  readonly allday: boolean;
  /** The event start, a naive-UTC datetime. */
  readonly start: Date;
  /** The all-day start date; defaults to the UTC date of `start`. */
  readonly startDate?: CalendarDate | null;
}

/**
 * `_get_event_google_id` (calendar_recurrence_rule.py:52-65): Google ids of
 * recurrence instances are `{recurrence google_id}_{UTC starting time}`, the
 * time compacted ISO8601 (`YYYYMMDDTHHMMSSZ`) for timed events and the date
 * (`YYYYMMDD`) for all-day ones. Null without a recurrence google id.
 */
export function getEventGoogleId(
  recurrenceGoogleId: string | null | undefined,
  event: EventGoogleIdInput,
): string | null {
  if (!recurrenceGoogleId) {
    return null;
  }
  const timeId = event.allday
    ? (event.startDate ?? formatDate(event.start)).replaceAll('-', '')
    : `${formatCompactIso(event.start)}Z`;
  return `${recurrenceGoogleId}_${timeId}`;
}

/**
 * `_compute_google_id` (calendar_event.py:32-43): a missing google id is
 * filled from the recurrence, and set to null (Odoo False) when there is no
 * recurrence. An existing google id is never overridden, even when the event
 * moved. The `start` dependency is deliberately absent in Odoo.
 */
export function computeEventGoogleId(
  currentGoogleId: string | null | undefined,
  recurrenceGoogleId: string | null | undefined,
): string | null {
  return currentGoogleId || recurrenceGoogleId || null;
}
