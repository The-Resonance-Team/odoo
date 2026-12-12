// Pure ports of the calendar.event attendee computes and helpers.
// Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee):
//   _compute_attendees_count           :390-407
//   _compute_invalid_email_partner_ids :427-432
//   _compute_is_organizer_alone        :488-500
//   find_partner_customer              :1934-1940
// single_email_re comes from odoo-old/odoo/tools/mail.py:804.
// The ORM record reads and writes stay in the caller.

import type { AttendeeState } from './attendee-state';

export interface AttendeesCount {
  readonly acceptedCount: number;
  readonly declinedCount: number;
  readonly tentativeCount: number;
  readonly attendeesCount: number;
  readonly awaitingCount: number;
}

/**
 * `_compute_attendees_count` (:390-407): state counts per event, the attendee
 * count from the event partners, and awaiting as the remainder. As in the
 * source, awaiting can be negative when more attendees answered than there
 * are partners.
 */
export function computeAttendeesCount(
  attendeeStates: readonly AttendeeState[],
  partnerCount: number,
): AttendeesCount {
  const counts = new Map<AttendeeState, number>();
  for (const state of attendeeStates) {
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  const acceptedCount = counts.get('accepted') ?? 0;
  const declinedCount = counts.get('declined') ?? 0;
  const tentativeCount = counts.get('tentative') ?? 0;
  return {
    acceptedCount,
    declinedCount,
    tentativeCount,
    attendeesCount: partnerCount,
    awaitingCount: partnerCount - acceptedCount - declinedCount - tentativeCount,
  };
}

export interface PartnerEmail {
  readonly partnerId: bigint;
  readonly email: string | null;
}

// single_email_re (mail.py:804): matches a string containing only one email.
const SINGLE_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

/**
 * `_compute_invalid_email_partner_ids` (:427-432): partners without an email
 * or with one that is not a single valid address. Python's `$` also matches
 * before a trailing newline while JavaScript's does not, so an address with a
 * trailing newline is invalid here and valid in Odoo.
 */
export function computeInvalidEmailPartnerIds(partners: readonly PartnerEmail[]): bigint[] {
  return partners
    .filter((partner) => !partner.email || !SINGLE_EMAIL_RE.test(partner.email))
    .map((partner) => partner.partnerId);
}

export interface AttendeeOrganizerRow {
  readonly attendeeId: bigint;
  readonly partnerId: bigint;
  readonly state: AttendeeState;
}

/**
 * `_compute_is_organizer_alone` (:488-500): true when the event has more than
 * one attendee and every attendee that is not the organizer declined. The
 * organizer is the attendee whose partner is the event's `partner_id`; a
 * single-attendee event is never flagged.
 */
export function computeIsOrganizerAlone(
  attendees: readonly AttendeeOrganizerRow[],
  organizerPartnerId: bigint | null,
): boolean {
  const organizerAttendeeIds = new Set(
    attendees
      .filter((attendee) => attendee.partnerId === organizerPartnerId)
      .map((attendee) => attendee.attendeeId),
  );
  const others = attendees.filter((attendee) => !organizerAttendeeIds.has(attendee.attendeeId));
  const allDeclined = !others.some((attendee) => attendee.state !== 'declined');
  return attendees.length > 1 && allDeclined;
}

/**
 * `find_partner_customer` (:1934-1940): the first attendee partner that is not
 * the organizer's. Odoo falls back to an empty calendar.attendee recordset
 * (a type mismatch that templates treat as falsy); the port returns null.
 */
export function findPartnerCustomer(
  attendeePartnerIds: readonly bigint[],
  organizerPartnerId: bigint | null,
): bigint | null {
  return attendeePartnerIds.find((partnerId) => partnerId !== organizerPartnerId) ?? null;
}
