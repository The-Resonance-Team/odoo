import { describe, expect, test } from 'bun:test';

import type { GoogleEventValuesInput } from '../index';
import { computeGoogleEventValues } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _google_values :360-441. Cases replayed from test_event_creation
//   (test_sync_odoo2google.py:47-84), test_event_without_attendee_state (:159),
//   test_event_allday_creation (:194), test_inactive_event (:220),
//   test_event_without_user (:146), test_event_available_privacy (:783),
//   test_event_busy_privacy (:809) and test_videocall_location_generation
//   (:1152).

function input(overrides: Partial<GoogleEventValuesInput> = {}): GoogleEventValuesInput {
  return {
    event: {
      id: 42,
      googleId: null,
      name: 'Event',
      description: '',
      location: null,
      allday: false,
      start: new Date('2020-01-15T08:00:00Z'),
      stop: new Date('2020-01-15T18:00:00Z'),
      guestsReadonly: false,
      privacy: 'private',
      showAs: 'busy',
      active: true,
      videocallLocation: null,
      userId: 1,
      userEmail: 'odoobot@example.com',
      attendees: [],
      alarms: [],
    },
    currentUserId: 1,
    currentUserEmail: 'odoobot@example.com',
    dbname: 'db',
    disableAutoVideocallLink: false,
    ownerHasGoogleToken: true,
    conferenceRequestId: 'request-id',
    ...overrides,
  };
}

describe('computeGoogleEventValues', () => {
  test('a timed event payload', () => {
    const values = computeGoogleEventValues(input());
    expect(values).toMatchObject({
      id: null,
      start: { date: null, dateTime: '2020-01-15T08:00:00+00:00' },
      end: { date: null, dateTime: '2020-01-15T18:00:00+00:00' },
      summary: 'Event',
      description: '',
      location: '',
      guestsCanModify: true,
      organizer: { email: 'odoobot@example.com', self: true },
      attendees: [],
      extendedProperties: { shared: { db_odoo_id: 42 } },
      reminders: { overrides: [], useDefault: false },
      visibility: 'private',
      transparency: 'opaque',
    });
    // No google id, no video, no location and auto link enabled: Google creates the meet link.
    expect(values.conferenceData).toEqual({ createRequest: { requestId: 'request-id' } });
  });

  test('all-day events send dates with an exclusive end', () => {
    const values = computeGoogleEventValues(
      input({
        event: {
          ...input().event,
          allday: true,
          start: new Date('2020-01-15T08:00:00Z'),
          stop: new Date('2020-01-15T18:00:00Z'),
        },
      }),
    );
    expect(values.start).toEqual({ date: '2020-01-15', dateTime: null });
    expect(values.end).toEqual({ date: '2020-01-16', dateTime: null });
  });

  test('an inactive event is cancelled', () => {
    const values = computeGoogleEventValues(input({ event: { ...input().event, active: false } }));
    expect(values.status).toBe('cancelled');
  });

  test('attendees drop missing emails, default the state and sort', () => {
    const values = computeGoogleEventValues(
      input({
        event: {
          ...input().event,
          attendees: [
            { emailNormalized: 'z@example.com', state: 'accepted' },
            { emailNormalized: null, state: 'accepted' },
            { emailNormalized: 'a@example.com', state: null },
          ],
        },
      }),
    );
    expect(values.attendees).toEqual([
      { email: 'a@example.com', responseStatus: 'needsAction' },
      { email: 'z@example.com', responseStatus: 'accepted' },
    ]);
  });

  test('only the first five alarms by id are sent', () => {
    const alarms = [7, 2, 5, 1, 9, 3, 8].map((id) => ({
      id,
      alarmType: id % 2 === 0 ? 'notification' : 'email',
      durationMinutes: id,
    }));
    const values = computeGoogleEventValues(input({ event: { ...input().event, alarms } }));
    expect(values.reminders.overrides.map((reminder) => reminder.minutes)).toEqual([1, 2, 3, 5, 7]);
    expect(values.reminders.overrides[0]!.method).toBe('email');
    expect(values.reminders.overrides[1]!.method).toBe('popup');
  });

  test('privacy members-only is private, free is transparent', () => {
    const values = computeGoogleEventValues(
      input({ event: { ...input().event, privacy: 'members_only', showAs: 'free' } }),
    );
    expect(values.visibility).toBe('private');
    expect(values.transparency).toBe('transparent');
    const publicEvent = computeGoogleEventValues(
      input({ event: { ...input().event, privacy: 'public', showAs: null } }),
    );
    expect(publicEvent.visibility).toBe('public');
    expect(publicEvent.transparency).toBeUndefined();
  });

  test('a foreign organizer without a token is stored as owner', () => {
    const values = computeGoogleEventValues(
      input({
        event: { ...input().event, userId: 5, userEmail: 'other@example.com' },
        ownerHasGoogleToken: false,
      }),
    );
    expect(values.extendedProperties.shared).toEqual({ db_odoo_id: 42, db_owner_id: 5 });
    expect(values.organizer).toEqual({ email: 'other@example.com', self: false });
  });

  test('a foreign organizer with a token stores no owner', () => {
    const values = computeGoogleEventValues(
      input({ event: { ...input().event, userId: 5, userEmail: 'other@example.com' } }),
    );
    expect(values.extendedProperties.shared).toEqual({ db_odoo_id: 42 });
  });

  test('an event without organizer keeps the minimal keys and private properties', () => {
    const values = computeGoogleEventValues(
      input({ event: { ...input().event, userId: null, userEmail: null } }),
    );
    expect(values.extendedProperties).toEqual({ private: { db_odoo_id: 42 } });
    expect(Object.keys(values).sort()).toEqual(
      ['attendees', 'end', 'extendedProperties', 'id', 'reminders', 'start', 'summary'].sort(),
    );
    // The organizer and other non-kept keys are pruned.
    expect(values.organizer).toBeUndefined();
  });

  test('conference data follows the video call rules', () => {
    // Existing google event without video call: clear the conference.
    const cleared = computeGoogleEventValues(
      input({ event: { ...input().event, googleId: 'gid' } }),
    );
    expect(cleared.conferenceData).toBeNull();
    // A location or a video call prevents the automatic link.
    expect(
      computeGoogleEventValues(input({ event: { ...input().event, location: 'Room' } }))
        .conferenceData,
    ).toBeUndefined();
    expect(
      computeGoogleEventValues(
        input({
          event: { ...input().event, videocallLocation: 'https://meet.google.com/abc' },
        }),
      ).conferenceData,
    ).toBeUndefined();
    // The configuration parameter can disable the automatic link.
    expect(
      computeGoogleEventValues(input({ disableAutoVideocallLink: true })).conferenceData,
    ).toBeUndefined();
  });
});
