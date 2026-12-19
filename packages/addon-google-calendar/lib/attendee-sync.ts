// Pure port of the calendar.attendee Google sync dispatch.
// Source: odoo-old/addons/google_calendar/models/calendar_attendee.py
//   _sync_event :30-37 (pinned 67611077d3ee).
// The API calls and user switching stay in the caller;
// docs/diff/google-calendar.md maps the method.

export interface AttendeeSyncEvent {
  readonly id: number;
  readonly googleId: string | null;
  readonly userId: number | null;
}

export interface AttendeeSyncPlan {
  /** Events synced by their organizer, grouped by organizer id. */
  readonly byOwner: ReadonlyMap<number, readonly number[]>;
  /** Events synced by the current user: no organizer or the current one. */
  readonly currentUserEventIds: readonly number[];
}

/**
 * `_sync_event` (calendar_attendee.py:30-37): after a response, linked events
 * are synced with their organizer's service when the organizer is another
 * user, and with the current user's service otherwise. Odoo iterates the
 * organizer recordset and subtracts the others from all events.
 */
export function planAttendeeEventSync(
  events: readonly AttendeeSyncEvent[],
  currentUserId: number,
): AttendeeSyncPlan {
  const linked = events.filter((event) => event.googleId);
  const otherEvents = linked.filter(
    (event) => event.userId !== null && event.userId !== currentUserId,
  );
  const byOwner = new Map<number, number[]>();
  for (const event of otherEvents) {
    const owner = event.userId!;
    const ids = byOwner.get(owner) ?? [];
    ids.push(event.id);
    byOwner.set(owner, ids);
  }
  const otherIds = new Set(otherEvents.map((event) => event.id));
  return {
    byOwner,
    currentUserEventIds: linked.filter((event) => !otherIds.has(event.id)).map((event) => event.id),
  };
}
