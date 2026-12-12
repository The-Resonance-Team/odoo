import { describe, expect, test } from 'bun:test';
import { computeAttendeeDetails } from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/res_partner.py
// (pinned 67611077d3ee), get_attendee_detail :82-106. Odoo ships no unit
// test for the mapping; the cases derive from the source and the fields the
// many2many_attendee widget reads.

const partners = new Map([
  [10n, { displayName: 'Wood Corner', partnerShare: false }],
  [11n, { displayName: 'Bob Portal', partnerShare: true }],
  [12n, { displayName: 'Ann Organizer', partnerShare: false }],
]);

const attendees = [
  {
    attendeeId: 1n,
    partnerId: 10n,
    state: 'accepted' as const,
    eventId: 100n,
    eventUserId: 5n,
    eventOrganizerPartnerId: 10n,
    eventIsOrganizerAlone: true,
  },
  {
    attendeeId: 2n,
    partnerId: 11n,
    state: 'declined' as const,
    eventId: 100n,
    eventUserId: 5n,
    eventOrganizerPartnerId: 10n,
    eventIsOrganizerAlone: true,
  },
  {
    attendeeId: 3n,
    partnerId: 12n,
    state: 'needsAction' as const,
    eventId: 101n,
    eventUserId: 6n,
    eventOrganizerPartnerId: 12n,
    eventIsOrganizerAlone: false,
  },
];

describe('computeAttendeeDetails', () => {
  // get_attendee_detail (:82-106).
  test('one detail row per attendee of a selected partner', () => {
    expect(
      computeAttendeeDetails({
        attendees,
        selectedPartnerIds: [10n, 11n, 12n],
        partners,
        currentUserId: 5n,
        currentPartnerId: 10n,
      }),
    ).toEqual([
      {
        id: 10n,
        name: 'Wood Corner',
        status: 'accepted',
        eventId: 100n,
        attendeeId: 1n,
        isAlone: true,
        isOrganizer: 1,
        isInternal: true,
      },
      {
        id: 11n,
        name: 'Bob Portal',
        status: 'declined',
        eventId: 100n,
        attendeeId: 2n,
        isAlone: false,
        isOrganizer: 0,
        isInternal: false,
      },
      {
        id: 12n,
        name: 'Ann Organizer',
        status: 'needsAction',
        eventId: 101n,
        attendeeId: 3n,
        isAlone: false,
        isOrganizer: 1,
        isInternal: true,
      },
    ]);
  });

  test('attendees of partners outside the requested set are left out', () => {
    const details = computeAttendeeDetails({
      attendees,
      selectedPartnerIds: [11n],
      partners,
      currentUserId: 5n,
      currentPartnerId: 10n,
    });
    expect(details.map((detail) => detail.attendeeId)).toEqual([2n]);
  });

  test('is_alone requires the current user to be the event user and the organizer', () => {
    // attendee_is_organizer = env.user == event.user_id and partner == user partner.
    const asOtherUser = computeAttendeeDetails({
      attendees: [attendees[0]],
      selectedPartnerIds: [10n],
      partners,
      currentUserId: 9n,
      currentPartnerId: 10n,
    });
    expect(asOtherUser[0]?.isAlone).toBe(false);
    const asOtherPartner = computeAttendeeDetails({
      attendees: [attendees[0]],
      selectedPartnerIds: [10n],
      partners,
      currentUserId: 5n,
      currentPartnerId: 99n,
    });
    expect(asOtherPartner[0]?.isAlone).toBe(false);
  });

  test('a partner without data is skipped (Odoo would fail the read)', () => {
    const details = computeAttendeeDetails({
      attendees: [{ ...attendees[0], attendeeId: 4n, partnerId: 13n }],
      selectedPartnerIds: [13n],
      partners,
      currentUserId: 5n,
      currentPartnerId: 10n,
    });
    expect(details).toEqual([]);
  });
});
