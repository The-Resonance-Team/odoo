import { describe, expect, test } from 'bun:test';
import {
  computeActivityDeadlineFromStart,
  computeAttendeesCount,
  computeInvalidEmailPartnerIds,
  computeIsOrganizerAlone,
  findPartnerCustomer,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py
// (pinned 67611077d3ee). Odoo cases:
// odoo-old/addons/calendar/tests/test_attendees.py
// (test_attendee_without_email, test_attendee_with_invalid_email,
// test_attendee_unavailabilities) and test_calendar_activity.py
// (test_synchronize_activity_timezone, test_synchronize_activity_timezone_allday).

describe('computeActivityDeadlineFromStart', () => {
  // _get_activity_deadline_from_start (:1631-1643).
  test('a timed event reads the start in the user timezone', () => {
    // test_synchronize_activity_timezone: 2025-06-27 21:00 UTC is the 28th
    // in Australia/Brisbane.
    expect(
      computeActivityDeadlineFromStart(
        new Date('2025-06-27T21:00:00Z'),
        false,
        'Australia/Brisbane',
      ),
    ).toBe('2025-06-28');
  });

  test('without a timezone the naive UTC date is used', () => {
    expect(computeActivityDeadlineFromStart(new Date('2025-06-27T21:00:00Z'), false, null)).toBe(
      '2025-06-27',
    );
    expect(computeActivityDeadlineFromStart(new Date('2025-06-27T21:00:00Z'), false, '')).toBe(
      '2025-06-27',
    );
  });

  test('an all-day event ignores the timezone', () => {
    // test_synchronize_activity_timezone_allday: same day, timezone ignored.
    expect(
      computeActivityDeadlineFromStart(new Date('2025-06-27T21:00:00Z'), true, 'Pacific/Honolulu'),
    ).toBe('2025-06-27');
  });
});

describe('computeAttendeesCount', () => {
  // _compute_attendees_count (:390-407).
  test('states are counted and awaiting is the remainder', () => {
    expect(
      computeAttendeesCount(['accepted', 'accepted', 'declined', 'tentative', 'needsAction'], 6),
    ).toEqual({
      acceptedCount: 2,
      declinedCount: 1,
      tentativeCount: 1,
      attendeesCount: 6,
      awaitingCount: 2,
    });
  });

  test('awaiting can be negative when answers exceed partners', () => {
    expect(computeAttendeesCount(['accepted', 'accepted'], 1)).toEqual({
      acceptedCount: 2,
      declinedCount: 0,
      tentativeCount: 0,
      attendeesCount: 1,
      awaitingCount: -1,
    });
  });

  test('no attendees counts nothing', () => {
    expect(computeAttendeesCount([], 0)).toEqual({
      acceptedCount: 0,
      declinedCount: 0,
      tentativeCount: 0,
      attendeesCount: 0,
      awaitingCount: 0,
    });
  });
});

describe('computeInvalidEmailPartnerIds', () => {
  // _compute_invalid_email_partner_ids (:427-432), single_email_re
  // (odoo-old/odoo/tools/mail.py:804). Odoo cases:
  // test_attendee_without_email and test_attendee_with_invalid_email.
  test('a missing or non-address email is invalid', () => {
    expect(
      computeInvalidEmailPartnerIds([
        { partnerId: 1n, email: 'valid@example.com' },
        { partnerId: 2n, email: "I'm an invalid email" },
        { partnerId: 3n, email: null },
      ]),
    ).toEqual([2n, 3n]);
  });

  test('the regex accepts one address only', () => {
    expect(computeInvalidEmailPartnerIds([{ partnerId: 1n, email: 'a@b.co' }])).toEqual([]);
    expect(computeInvalidEmailPartnerIds([{ partnerId: 1n, email: 'a@b.co, c@d.co' }])).toEqual([
      1n,
    ]);
    expect(computeInvalidEmailPartnerIds([{ partnerId: 1n, email: 'a@b.c' }])).toEqual([1n]);
  });

  test('a trailing newline is invalid here although Python $ would match it', () => {
    expect(computeInvalidEmailPartnerIds([{ partnerId: 1n, email: 'a@b.co\n' }])).toEqual([1n]);
  });
});

describe('computeIsOrganizerAlone', () => {
  // _compute_is_organizer_alone (:488-500).
  const organizer = { attendeeId: 1n, partnerId: 10n, state: 'accepted' as const };

  test('every other attendee declined', () => {
    expect(
      computeIsOrganizerAlone(
        [organizer, { attendeeId: 2n, partnerId: 11n, state: 'declined' }],
        10n,
      ),
    ).toBe(true);
  });

  test('one other attendee not declined', () => {
    expect(
      computeIsOrganizerAlone(
        [organizer, { attendeeId: 2n, partnerId: 11n, state: 'tentative' }],
        10n,
      ),
    ).toBe(false);
    expect(
      computeIsOrganizerAlone(
        [organizer, { attendeeId: 2n, partnerId: 11n, state: 'needsAction' }],
        10n,
      ),
    ).toBe(false);
  });

  test('a single attendee is never alone', () => {
    expect(computeIsOrganizerAlone([organizer], 10n)).toBe(false);
  });

  test('without an organizer attendee every attendee is checked', () => {
    // organizer is empty, so attendee_ids - organizer is everyone.
    expect(
      computeIsOrganizerAlone(
        [
          { attendeeId: 2n, partnerId: 11n, state: 'declined' },
          { attendeeId: 3n, partnerId: 12n, state: 'declined' },
        ],
        10n,
      ),
    ).toBe(true);
  });
});

describe('findPartnerCustomer', () => {
  // find_partner_customer (:1934-1940).
  test('the first attendee partner that is not the organizer', () => {
    expect(findPartnerCustomer([10n, 11n, 12n], 10n)).toBe(11n);
  });

  test('no customer partner is null (an empty attendee recordset in Odoo)', () => {
    expect(findPartnerCustomer([10n], 10n)).toBeNull();
    expect(findPartnerCustomer([], 10n)).toBeNull();
  });

  test('without an organizer the first attendee is the customer', () => {
    expect(findPartnerCustomer([10n, 11n], null)).toBe(10n);
  });
});
