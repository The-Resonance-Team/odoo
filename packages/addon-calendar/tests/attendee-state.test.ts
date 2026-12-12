import { describe, expect, test } from 'bun:test';
import {
  ATTENDEE_STATE_SELECTION,
  attendeeResponseKindForStatus,
  computeAttendeeCreateValues,
  computeCommonName,
  computeMailTz,
  computeUnsubscribePartnerIds,
  DEFAULT_ATTENDEE_STATE,
  planAttendeeResponse,
  planResetAttendeesStatus,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_attendee.py
// (pinned 67611077d3ee) and calendar_event.py. Odoo cases:
// odoo-old/addons/calendar/tests/test_attendees.py and
// test_event_recurrence.py:1090-1117.

describe('attendee state selection', () => {
  // STATE_SELECTION (calendar_attendee.py:24-29) and the state default (:42).
  test('the selection keeps the source order and labels', () => {
    expect(ATTENDEE_STATE_SELECTION).toEqual([
      ['accepted', 'Yes'],
      ['declined', 'No'],
      ['tentative', 'Maybe'],
      ['needsAction', 'Needs Action'],
    ]);
    expect(DEFAULT_ATTENDEE_STATE).toBe('needsAction');
  });
});

describe('computeCommonName', () => {
  // _compute_common_name (:46-49): partner name or email.
  test('the partner name wins over the email', () => {
    expect(computeCommonName('Wood Corner', 'wood@example.com')).toBe('Wood Corner');
  });

  test('the email is the fallback', () => {
    expect(computeCommonName('', 'wood@example.com')).toBe('wood@example.com');
    expect(computeCommonName(null, 'wood@example.com')).toBe('wood@example.com');
  });

  test('both empty is null (Odoo False)', () => {
    expect(computeCommonName(null, null)).toBeNull();
    expect(computeCommonName(undefined, undefined)).toBeNull();
  });
});

describe('computeMailTz', () => {
  // _compute_mail_tz (:51-53): the partner timezone.
  test('the partner timezone is copied', () => {
    expect(computeMailTz('Europe/Brussels')).toBe('Europe/Brussels');
  });

  test('an unset timezone is null (Odoo False)', () => {
    expect(computeMailTz(null)).toBeNull();
    expect(computeMailTz('')).toBeNull();
  });
});

describe('computeAttendeeCreateValues', () => {
  // create (:55-69). Odoo case: test_attendee_add_self asserts the current
  // user's attendee is accepted (test_attendees.py:83-90).
  test('the current partner without a state is accepted', () => {
    expect(computeAttendeeCreateValues({ partnerId: 7n }, 7n)).toEqual({
      state: 'accepted',
      email: null,
    });
  });

  test('another partner keeps the needsAction default', () => {
    expect(computeAttendeeCreateValues({ partnerId: 8n }, 7n).state).toBe('needsAction');
  });

  // test_attendee_added_create_with_specific_states (test_attendees.py:45-64)
  // passes explicit states and expects them kept.
  test('an explicit state is kept, even for the current partner', () => {
    expect(computeAttendeeCreateValues({ partnerId: 7n, state: 'needsAction' }, 7n).state).toBe(
      'needsAction',
    );
    expect(computeAttendeeCreateValues({ partnerId: 7n, state: 'tentative' }, 7n).state).toBe(
      'tentative',
    );
  });

  test('a missing email is taken from the first common-name part with an @', () => {
    expect(
      computeAttendeeCreateValues(
        { partnerId: 8n, commonName: 'Doe: john.doe@example.com: other@example.com' },
        7n,
      ).email,
    ).toBe(' john.doe@example.com'); // no trimming, like the source
  });

  test('a common name without an address writes an empty email', () => {
    expect(computeAttendeeCreateValues({ partnerId: 8n, commonName: 'John Doe' }, 7n).email).toBe(
      '',
    );
  });

  test('an existing email is not overwritten', () => {
    expect(
      computeAttendeeCreateValues(
        { partnerId: 8n, email: 'kept@example.com', commonName: 'x:other@example.com' },
        7n,
      ).email,
    ).toBeNull();
  });
});

describe('planAttendeeResponse', () => {
  // do_accept (:224-232), do_decline (:234-242), do_tentative (:220-222).
  test('accept posts an invitation message and accepts', () => {
    expect(planAttendeeResponse('accepted', 'Wood Corner')).toEqual({
      state: 'accepted',
      message: {
        body: 'Wood Corner has accepted the invitation',
        subtypeXmlid: 'calendar.subtype_invitation',
        authorIsAttendeePartner: true,
      },
    });
  });

  test('decline posts an invitation message and declines', () => {
    expect(planAttendeeResponse('declined', 'Wood Corner')).toEqual({
      state: 'declined',
      message: {
        body: 'Wood Corner has declined the invitation',
        subtypeXmlid: 'calendar.subtype_invitation',
        authorIsAttendeePartner: true,
      },
    });
  });

  test('tentative only writes', () => {
    expect(planAttendeeResponse('tentative', 'Wood Corner')).toEqual({
      state: 'tentative',
      message: null,
    });
  });

  test('an empty common name interpolates False like Python %s', () => {
    expect(planAttendeeResponse('accepted', null).message?.body).toBe(
      'False has accepted the invitation',
    );
  });
});

describe('attendeeResponseKindForStatus', () => {
  // change_attendee_status (:1928-1932).
  test('accepted and declined map to their methods, anything else to tentative', () => {
    expect(attendeeResponseKindForStatus('accepted')).toBe('accepted');
    expect(attendeeResponseKindForStatus('declined')).toBe('declined');
    expect(attendeeResponseKindForStatus('tentative')).toBe('tentative');
    expect(attendeeResponseKindForStatus('needsAction')).toBe('tentative');
  });
});

describe('planResetAttendeesStatus', () => {
  // _reset_attendees_status (calendar_event.py:1956-1962). Odoo case:
  // test_event_recurrence.py:1090-1117 expects the organizer accepted and
  // the other attendees needsAction after a time update.
  test('the current partner is accepted and the others need action', () => {
    expect(
      planResetAttendeesStatus(
        [
          { attendeeId: 1n, partnerId: 10n },
          { attendeeId: 2n, partnerId: 11n },
          { attendeeId: 3n, partnerId: 12n },
        ],
        10n,
      ),
    ).toEqual([
      { attendeeId: 1n, state: 'accepted' },
      { attendeeId: 2n, state: 'needsAction' },
      { attendeeId: 3n, state: 'needsAction' },
    ]);
  });
});

describe('computeUnsubscribePartnerIds', () => {
  // _unsubscribe_partner (:83-86): attendee partners that follow the event.
  test('only partners that are followers are unsubscribed, in attendee order', () => {
    expect(computeUnsubscribePartnerIds([3n, 1n, 2n], [2n, 3n])).toEqual([3n, 2n]);
  });

  test('a partner repeated by several attendees is unsubscribed once', () => {
    expect(computeUnsubscribePartnerIds([1n, 1n], [1n])).toEqual([1n]);
  });

  test('no follower overlap unsubscribes nobody', () => {
    expect(computeUnsubscribePartnerIds([1n], [2n])).toEqual([]);
    expect(computeUnsubscribePartnerIds([], [1n])).toEqual([]);
  });
});
