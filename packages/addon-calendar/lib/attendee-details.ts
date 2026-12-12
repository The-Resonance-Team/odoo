// Pure port of the calendar attendee details served to the web client.
// Source: odoo-old/addons/calendar/models/res_partner.py (pinned
// 67611077d3ee)
//   get_attendee_detail :82-106
// The browse of the meeting ids and the partner recordset stay in the caller:
// the rows, the selected partners and the current user are values here.

import type { AttendeeState } from './attendee-state';

export interface AttendeeDetailRow {
  readonly attendeeId: bigint;
  readonly partnerId: bigint;
  readonly state: AttendeeState;
  readonly eventId: bigint;
  /** `event_id.user_id.id`; null when unset. */
  readonly eventUserId: bigint | null;
  /** `event_id.user_id.partner_id.id`; null when unset. */
  readonly eventOrganizerPartnerId: bigint | null;
  /** `event_id.is_organizer_alone` (event-attendee-computes). */
  readonly eventIsOrganizerAlone: boolean;
}

export interface AttendeeDetailPartner {
  /** `res.partner.display_name`. */
  readonly displayName: string;
  /** `res.partner.partner_share`. */
  readonly partnerShare: boolean;
}

export interface AttendeeDetailValues {
  /** `meetings.attendee_ids`, in recordset order. */
  readonly attendees: readonly AttendeeDetailRow[];
  /** `self`: the partners the details are requested for. */
  readonly selectedPartnerIds: readonly bigint[];
  /** Partner data by id for the attendees and the current user. */
  readonly partners: ReadonlyMap<bigint, AttendeeDetailPartner>;
  readonly currentUserId: bigint;
  readonly currentPartnerId: bigint;
}

export interface AttendeeDetail {
  readonly id: bigint;
  readonly name: string;
  readonly status: AttendeeState;
  readonly eventId: bigint;
  readonly attendeeId: bigint;
  readonly isAlone: boolean;
  readonly isOrganizer: 0 | 1;
  readonly isInternal: boolean;
}

/**
 * `get_attendee_detail` (:82-106): for each attendee of the meetings whose
 * partner is in the requested partners, one detail row. `is_alone` is set
 * only for the organizer of an event flagged organizer-alone, `is_organizer`
 * is 1 for the event organizer's partner, and `is_internal` is the opposite
 * of the partner being a share (portal) partner. A partner missing from
 * `partners` would be an ORM read error in Odoo and is skipped here.
 */
export function computeAttendeeDetails(values: AttendeeDetailValues): AttendeeDetail[] {
  const selected = new Set(values.selectedPartnerIds);
  const details: AttendeeDetail[] = [];
  for (const attendee of values.attendees) {
    if (!selected.has(attendee.partnerId)) {
      continue;
    }
    const partner = values.partners.get(attendee.partnerId);
    if (!partner) {
      continue;
    }
    const attendeeIsOrganizer =
      values.currentUserId === attendee.eventUserId &&
      attendee.partnerId === values.currentPartnerId;
    details.push({
      id: attendee.partnerId,
      name: partner.displayName,
      status: attendee.state,
      eventId: attendee.eventId,
      attendeeId: attendee.attendeeId,
      isAlone: attendee.eventIsOrganizerAlone && attendeeIsOrganizer,
      isOrganizer: attendee.partnerId === attendee.eventOrganizerPartnerId ? 1 : 0,
      isInternal: !partner.partnerShare,
    });
  }
  return details;
}
