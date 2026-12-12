// Pure ports of the calendar.event attendee and mailing helpers.
// Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee):
//   _attendees_values                 :1311-1349
//   _skip_send_mail_status_update      :1595-1597
//   _track_log_get_default_subtype     :1599-1602
//   _get_activity_deadline_from_start  :1631-1643
//   _get_new_invited_attendees         :2074-2079
// The ORM searches, writes and commands execution stay in the caller.

import type { CalendarDate } from '@odoo/addon-mail';

import { localCalendarDate, naiveCalendarDate } from './wall-clock';

export interface ExistingAttendee {
  readonly attendeeId: bigint;
  readonly partnerId: bigint;
}

export interface AttendeeCommandsPlan {
  /** Attendees unlinked for the removed partners, in the given row order. */
  readonly unlinkAttendeeIds: readonly bigint[];
  /** Partners whose attendee is created, in command order (duplicates kept). */
  readonly createPartnerIds: readonly bigint[];
}

/**
 * `_attendees_values` (:1311-1349): derive attendee commands from partner
 * commands.
 *
 * - A plain list of integers is a `Command.set`.
 * - Commands 2/3 (delete/unlink) remove a partner; 6 (set) removes partners
 *   absent from the new set and adds the new ones; 4 (link) adds a partner not
 *   already on the event. Commands 0 and 1 are not supported and ignored.
 * - Attendees of removed partners are unlinked (`[2, attendee.id]`), then one
 *   attendee is created per added partner (`[0, 0, {'partner_id': id}]`).
 *
 * `existingAttendees` are the attendees of the events being written (the
 * source searches them by event and removed partner). Odoo builds id lists
 * from Python sets (arbitrary order) and keeps duplicates in the added list;
 * the port keeps the given order and the same duplicate behavior.
 */
export function planAttendeeCommands(
  partnerCommands:
    | readonly (number | bigint | readonly [number, ...unknown[]])[]
    | null
    | undefined,
  existingPartnerIds: readonly bigint[],
  existingAttendees: readonly ExistingAttendee[] = [],
): AttendeeCommandsPlan {
  const first = partnerCommands?.[0];
  const commands: readonly (number | bigint | readonly [number, ...unknown[]])[] =
    partnerCommands && (typeof first === 'number' || typeof first === 'bigint')
      ? [[6, 0, partnerCommands]]
      : (partnerCommands ?? []);

  const existing = new Set(existingPartnerIds);
  const removedPartnerIds: bigint[] = [];
  const addedPartnerIds: bigint[] = [];
  for (const command of commands) {
    if (typeof command === 'number' || typeof command === 'bigint') {
      continue;
    }
    const op = command[0];
    if (op === 2 || op === 3) {
      removedPartnerIds.push(command[1] as bigint);
    } else if (op === 6) {
      const target = (command[2] ?? []) as readonly bigint[];
      const targetSet = new Set(target);
      for (const partnerId of existingPartnerIds) {
        if (!targetSet.has(partnerId)) {
          removedPartnerIds.push(partnerId);
        }
      }
      for (const partnerId of target) {
        if (!existing.has(partnerId)) {
          addedPartnerIds.push(partnerId);
        }
      }
    } else if (op === 4) {
      const partnerId = command[1] as bigint;
      if (!existing.has(partnerId)) {
        addedPartnerIds.push(partnerId);
      }
    }
  }

  const removed = new Set(removedPartnerIds);
  return {
    unlinkAttendeeIds: existingAttendees
      .filter((attendee) => removed.has(attendee.partnerId))
      .map((attendee) => attendee.attendeeId),
    createPartnerIds: addedPartnerIds,
  };
}

/**
 * `_get_new_invited_attendees` (:2074-2079): when the event stops being a
 * draft, every current attendee is invited; otherwise only attendees that
 * were not there before. Recordset differences keep the current order.
 */
export function computeNewInvitedAttendees(
  currentAttendeeIds: readonly bigint[],
  previousAttendeeIds: readonly bigint[],
  updateVals: Readonly<Record<string, unknown>>,
): bigint[] {
  if (Object.hasOwn(updateVals, 'is_draft') && !updateVals.is_draft) {
    return [...currentAttendeeIds];
  }
  const previous = new Set(previousAttendeeIds);
  return currentAttendeeIds.filter((attendeeId) => !previous.has(attendeeId));
}

/**
 * `_skip_send_mail_status_update` (:1595-1597): draft events send no
 * invitation or cancellation mail.
 */
export function computeSkipSendMailStatusUpdate(isDraft: boolean): boolean {
  return isDraft;
}

/** The calendar subtypes tracked on time or location changes. */
export type CalendarTrackingSubtype = 'calendar.mt_calendar_event_updated';

const TRACKED_TIME_FIELDS = new Set(['start', 'stop', 'location']);

/**
 * `_track_log_get_default_subtype` (:1599-1602): a change of start, stop or
 * location logs under the event-updated subtype; otherwise null, meaning the
 * mail.thread default applies.
 */
export function computeTrackLogDefaultSubtype(
  trackInitValues: readonly string[],
): CalendarTrackingSubtype | null {
  return trackInitValues.some((field) => TRACKED_TIME_FIELDS.has(field))
    ? 'calendar.mt_calendar_event_updated'
    : null;
}

/**
 * `_get_activity_deadline_from_start` (:1631-1643): the activity deadline is
 * the event start's date; for a timed event with a user timezone, the date is
 * read in that timezone first. `start` is a naive UTC datetime.
 */
export function computeActivityDeadlineFromStart(
  start: Date,
  allday: boolean,
  tz: string | null,
): CalendarDate {
  if (tz && !allday) {
    return localCalendarDate(start, tz);
  }
  return naiveCalendarDate(start);
}
