// Pure ports of Odoo 20 res.partner calendar extensions.
// Source: odoo-old/addons/calendar/models/res_partner.py (pinned
// 67611077d3ee). Recordsets, SQL, access rules, actions and writes stay in
// the caller; docs/diff/calendar.md maps every method.

import type { CalendarDate } from '@odoo/addon-mail';

import { wallParts } from './datetime';

/** One res.partner row of the `child_of` hierarchy (`all_partners`). */
export interface PartnerNode {
  readonly id: number;
  readonly parentId: number | null;
}

/** One row of the calendar_event_res_partner_rel grouping. */
export interface MeetingRow {
  readonly partnerId: number;
  readonly eventId: number;
}

export interface MeetingInput {
  /** The partners whose meeting ids are computed (self.ids). */
  readonly partnerIds: readonly number[];
  /** `search_fetch([('id', 'child_of', self.ids)])`: self and all descendants. */
  readonly partners: readonly PartnerNode[];
  readonly meetingRows: readonly MeetingRow[];
}

/**
 * `_compute_meeting` (res_partner.py:49-80): event ids per partner, where a
 * partner also carries the events of its descendants in the hierarchy.
 * Odoo returns `list(set(...))`; the port sorts ascending for determinism.
 */
export function computeMeeting(input: MeetingInput): Map<number, number[]> {
  const allPartnerIds = new Set(input.partners.map((partner) => partner.id));
  const parentById = new Map(
    input.partners.map((partner) => [partner.id, partner.parentId] as const),
  );
  const meetings = new Map<number, Set<number>>();
  for (const row of input.meetingRows) {
    let events = meetings.get(row.partnerId);
    if (!events) {
      events = new Set();
      meetings.set(row.partnerId, events);
    }
    events.add(row.eventId);
  }

  const selfIds = new Set(input.partnerIds);
  for (const partnerId of [...meetings.keys()]) {
    let current = partnerId;
    let parentId = parentById.get(current) ?? null;
    while (parentId != null && allPartnerIds.has(parentId)) {
      current = parentId;
      if (selfIds.has(current)) {
        const source = meetings.get(partnerId) ?? new Set<number>();
        const target = meetings.get(current) ?? new Set<number>();
        for (const eventId of source) {
          target.add(eventId);
        }
        meetings.set(current, target);
      }
      parentId = parentById.get(current) ?? null;
    }
  }

  const result = new Map<number, number[]>();
  for (const id of input.partnerIds) {
    result.set(
      id,
      [...(meetings.get(id) ?? [])].sort((left, right) => left - right),
    );
  }
  return result;
}

/** `_compute_meeting_count` (res_partner.py:23-27): number of meetings of one partner. */
export function computeMeetingCount(
  meetings: ReadonlyMap<number, readonly number[]>,
  partnerId: number,
): number {
  return meetings.get(partnerId)?.length ?? 0;
}

export interface MeetingDisplay {
  readonly label: string;
  readonly nextDate: CalendarDate | null;
}

export interface MeetingDisplayInput {
  readonly partnerIds: readonly number[];
  readonly meetingCounts: ReadonlyMap<number, number>;
  /** Earliest upcoming meeting start per partner. */
  readonly nextMeetingStart: ReadonlyMap<number, Date>;
  /** Partner timezone; absent means the context/UTC timezone. */
  readonly partnerTimeZones?: ReadonlyMap<number, string | null>;
}

/**
 * `_compute_meeting_display` (res_partner.py:29-47): "Next Meeting" with the
 * date of the next meeting, "Meetings" when only past ones exist, "No
 * Meetings" otherwise. The labels are Odoo's English source strings;
 * translations are not applied.
 */
export function computeMeetingDisplay(input: MeetingDisplayInput): Map<number, MeetingDisplay> {
  const result = new Map<number, MeetingDisplay>();
  for (const partnerId of input.partnerIds) {
    const next = input.nextMeetingStart.get(partnerId);
    if (next) {
      const timeZone = input.partnerTimeZones?.get(partnerId) || 'UTC';
      const [year, month, day] = wallParts(next, timeZone);
      result.set(partnerId, {
        label: 'Next Meeting',
        nextDate: `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      });
    } else if (input.meetingCounts.get(partnerId)) {
      result.set(partnerId, { label: 'Meetings', nextDate: null });
    } else {
      result.set(partnerId, { label: 'No Meetings', nextDate: null });
    }
  }
  return result;
}

export interface AttendeeRecord {
  readonly id: number;
  readonly partnerId: number;
  readonly state: string;
  readonly eventId: number;
  readonly eventUserId: number;
  readonly eventUserPartnerId: number;
  readonly eventIsOrganizerAlone: boolean;
  readonly partnerDisplayName: string;
  readonly partnerShare: boolean;
}

export interface AttendeeDetailInput {
  /** res.partner ids in `self`. */
  readonly partnerIds: readonly number[];
  readonly currentUserId: number;
  readonly currentUserPartnerId: number;
  /** `meetings.attendee_ids`, meetings in browse order. */
  readonly attendees: readonly AttendeeRecord[];
}

export interface AttendeeDetail {
  readonly id: number;
  readonly name: string;
  readonly status: string;
  readonly eventId: number;
  readonly attendeeId: number;
  readonly isAlone: boolean;
  readonly isOrganizer: 0 | 1;
  readonly isInternal: boolean;
}

/**
 * `get_attendee_detail` (res_partner.py:82-106): attendee rows for meetings,
 * restricted to the partners in `self`, flagging the organizer and whether the
 * organizer is alone.
 */
export function getAttendeeDetail(input: AttendeeDetailInput): AttendeeDetail[] {
  const partnerIds = new Set(input.partnerIds);
  const details: AttendeeDetail[] = [];
  for (const attendee of input.attendees) {
    if (!partnerIds.has(attendee.partnerId)) {
      continue;
    }
    const attendeeIsOrganizer =
      input.currentUserId === attendee.eventUserId &&
      attendee.partnerId === input.currentUserPartnerId;
    details.push({
      id: attendee.partnerId,
      name: attendee.partnerDisplayName,
      status: attendee.state,
      eventId: attendee.eventId,
      attendeeId: attendee.id,
      isAlone: attendee.eventIsOrganizerAlone && attendeeIsOrganizer,
      isOrganizer: attendee.partnerId === attendee.eventUserPartnerId ? 1 : 0,
      isInternal: !attendee.partnerShare,
    });
  }
  return details;
}

export interface BusyEvent {
  readonly id: number;
  readonly partnerIds: readonly number[];
  readonly start: Date;
  readonly stop: Date;
  readonly showAs: string;
}

export interface BusyCalendarEventsInput {
  /** Candidate events; the calendar search domain is applied here. */
  readonly events: readonly BusyEvent[];
  readonly partnerIds: readonly number[];
  readonly startDatetime: Date;
  readonly endDatetime: Date;
}

/**
 * `_get_busy_calendar_events` (res_partner.py:136-155): busy events
 * intersecting the interval, grouped by every partner attending them.
 */
export function getBusyCalendarEvents(input: BusyCalendarEventsInput): Map<number, number[]> {
  const partnerIds = new Set(input.partnerIds);
  const result = new Map<number, number[]>();
  for (const event of input.events) {
    if (
      event.stop.getTime() < input.startDatetime.getTime() ||
      event.start.getTime() > input.endDatetime.getTime() ||
      event.showAs !== 'busy' ||
      !event.partnerIds.some((partnerId) => partnerIds.has(partnerId))
    ) {
      continue;
    }
    for (const partnerId of event.partnerIds) {
      const events = result.get(partnerId);
      if (events) {
        if (!events.includes(event.id)) events.push(event.id);
      } else {
        result.set(partnerId, [event.id]);
      }
    }
  }
  return result;
}

/**
 * `_creation_message` (res_partner.py:108-113): the calendar-sync context
 * overrides the base creation message.
 */
export function computeCreationMessage(
  mailCreateLogFromCalendarSync: boolean,
  fallback: string,
): string {
  return mailCreateLogFromCalendarSync ? 'Contact created through Calendar sync.' : fallback;
}
