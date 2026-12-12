// Pure ports of the calendar.attendee state decisions.
// Source: odoo-old/addons/calendar/models/calendar_attendee.py (pinned
// 67611077d3ee):
//   STATE_SELECTION          :24-29
//   state field default      :42
//   _compute_common_name     :46-49
//   _compute_mail_tz         :51-53
//   create                   :55-69
//   _unsubscribe_partner     :83-86
//   do_tentative             :220-222
//   do_accept                :224-232
//   do_decline               :234-242
// and odoo-old/addons/calendar/models/calendar_event.py:
//   change_attendee_status   :1919-1932
//   _reset_attendees_status  :1956-1962
// The ORM writes, searches, access checks and chatter posts stay in the
// caller: states and message plans are outputs.

export type AttendeeState = 'accepted' | 'declined' | 'tentative' | 'needsAction';

/** The `state` selection (calendar_attendee.py:24-29), in source order. */
export const ATTENDEE_STATE_SELECTION: readonly (readonly [AttendeeState, string])[] = [
  ['accepted', 'Yes'],
  ['declined', 'No'],
  ['tentative', 'Maybe'],
  ['needsAction', 'Needs Action'],
];

/** The `state` field default (calendar_attendee.py:42). */
export const DEFAULT_ATTENDEE_STATE: AttendeeState = 'needsAction';

/**
 * `_compute_common_name` (:46-49): the partner name, else the related email.
 * Odoo stores False when both are empty; here that is null.
 */
export function computeCommonName(
  partnerName: string | null | undefined,
  email: string | null | undefined,
): string | null {
  return partnerName || email || null;
}

/**
 * `_compute_mail_tz` (:51-53): the attendee's timezone is the partner's.
 * An unset selection value is Odoo False, here null.
 */
export function computeMailTz(partnerTz: string | null | undefined): string | null {
  return partnerTz || null;
}

export interface AttendeeCreateInput {
  /** `partner_id`. */
  readonly partnerId: bigint;
  /** `state` when given. */
  readonly state?: AttendeeState | null;
  /** `email` when given (a related partner email). */
  readonly email?: string | null;
  /** `common_name` when given. */
  readonly commonName?: string | null;
}

export interface AttendeeCreateValues {
  /** The effective state: accepted for the current partner, else the default. */
  readonly state: AttendeeState;
  /**
   * The email written from the common name: null when nothing is written (the
   * related partner email applies), '' when the name holds no address.
   */
  readonly email: string | null;
}

/**
 * `create` value decisions (:55-69): an attendee of the current partner
 * without an explicit state is the organizer and becomes accepted; any other
 * attendee keeps the selection default. A missing email is derived from the
 * common name when given: the first colon-separated part holding an '@', else
 * ''. Odoo mutates the values dict; the port returns the decision.
 */
export function computeAttendeeCreateValues(
  values: AttendeeCreateInput,
  currentPartnerId: bigint,
): AttendeeCreateValues {
  const state =
    values.state ?? (values.partnerId === currentPartnerId ? 'accepted' : DEFAULT_ATTENDEE_STATE);
  let email: string | null = null;
  if (!values.email && values.commonName) {
    email = values.commonName.split(':').find((part) => part.includes('@')) ?? '';
  }
  return { state, email };
}

export type AttendeeResponseKind = 'accepted' | 'declined' | 'tentative';

export interface AttendeeInvitationMessage {
  /** The chatter body, `_("%s has accepted the invitation", common_name)`. */
  readonly body: string;
  /** The posted subtype. */
  readonly subtypeXmlid: 'calendar.subtype_invitation';
  /** The author is the attendee's partner. */
  readonly authorIsAttendeePartner: true;
}

export interface AttendeeResponsePlan {
  /** The state written on the attendee recordset. */
  readonly state: AttendeeState;
  /** The message posted for the attendee before the write; null for tentative. */
  readonly message: AttendeeInvitationMessage | null;
}

/**
 * `do_accept` (:224-232), `do_decline` (:234-242) and `do_tentative`
 * (:220-222) for one attendee: accept and decline post an invitation-status
 * message authored by the attendee's partner, then the whole recordset is
 * written to the new state; tentative only writes.
 *
 * The body interpolates common_name like Python's `%`, so an empty value
 * prints False (null here).
 */
export function planAttendeeResponse(
  kind: AttendeeResponseKind,
  commonName: string | null,
): AttendeeResponsePlan {
  const name = commonName ?? 'False';
  if (kind === 'accepted') {
    return {
      state: 'accepted',
      message: {
        body: `${name} has accepted the invitation`,
        subtypeXmlid: 'calendar.subtype_invitation',
        authorIsAttendeePartner: true,
      },
    };
  }
  if (kind === 'declined') {
    return {
      state: 'declined',
      message: {
        body: `${name} has declined the invitation`,
        subtypeXmlid: 'calendar.subtype_invitation',
        authorIsAttendeePartner: true,
      },
    };
  }
  return { state: 'tentative', message: null };
}

/**
 * `change_attendee_status` dispatch (:1928-1932): accepted and declined map
 * to their methods, every other status (`tentative`, `needsAction`) to
 * tentative. The event selection around it (:1921-1927) is recurrence
 * plumbing, not ported.
 */
export function attendeeResponseKindForStatus(status: string): AttendeeResponseKind {
  if (status === 'accepted') {
    return 'accepted';
  }
  if (status === 'declined') {
    return 'declined';
  }
  return 'tentative';
}

export interface AttendeeStateRow {
  readonly attendeeId: bigint;
  readonly partnerId: bigint;
}

export interface AttendeeStateWrite {
  readonly attendeeId: bigint;
  readonly state: AttendeeState;
}

/**
 * `_reset_attendees_status` (calendar_event.py:1956-1962): the current
 * user's attendee is accepted, every other attendee needs action. Odoo writes
 * field by field; the port returns the writes.
 */
export function planResetAttendeesStatus(
  attendees: readonly AttendeeStateRow[],
  currentPartnerId: bigint,
): AttendeeStateWrite[] {
  return attendees.map((attendee) => ({
    attendeeId: attendee.attendeeId,
    state: attendee.partnerId === currentPartnerId ? 'accepted' : 'needsAction',
  }));
}

/**
 * `_unsubscribe_partner` (:83-86) for one event: the partners of the unlinked
 * attendees that also follow the event. `attendeePartnerIds` is the partner
 * list of the attendees being removed, `followerPartnerIds` the event's
 * message_partner_ids; the recordset intersection keeps the left order, and
 * duplicates collapse like a recordset.
 */
export function computeUnsubscribePartnerIds(
  attendeePartnerIds: readonly bigint[],
  followerPartnerIds: readonly bigint[],
): bigint[] {
  const followers = new Set(followerPartnerIds);
  const seen = new Set<bigint>();
  const result: bigint[] = [];
  for (const partnerId of attendeePartnerIds) {
    if (followers.has(partnerId) && !seen.has(partnerId)) {
      seen.add(partnerId);
      result.push(partnerId);
    }
  }
  return result;
}
