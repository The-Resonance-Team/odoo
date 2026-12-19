import { describe, expect, test } from 'bun:test';

import type { GoogleEventPayload } from '../index';
import {
  computeRecurrenceGoogleValues,
  computeRecurrenceOdooValues,
  computeRecurrenceWriteValues,
  planRecurrenceAttendeeUpdates,
  planRecurrenceWrite,
  RECURRENCE_GOOGLE_SYNCED_FIELDS,
  shouldRecreateRecurrence,
  shouldSyncRecurrence,
  transformRruleForGoogle,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_recurrence_rule.py
// (pinned 67611077d3ee): _get_event_google_id :52-65,
// _write_from_google :86-172, _odoo_values :212-217, _google_values :219-244,
// _should_be_synced :260-269. Cases replayed from test_recurrence
// (test_sync_google2odoo.py:503), test_recurrence_until_utc_boundary_negative_timezone
// (:2690) and test_sync_odoo2google.py test_event_until_utc :491.

describe('transformRruleForGoogle', () => {
  // _google_values :231-237.
  test('DTSTART is removed and the RRULE prefix is kept or added', () => {
    expect(
      transformRruleForGoogle('DTSTART:20210215T080000\nRRULE:FREQ=WEEKLY;COUNT=2;BYDAY=MO'),
    ).toEqual(['RRULE:FREQ=WEEKLY;COUNT=2;BYDAY=MO']);
    expect(transformRruleForGoogle('FREQ=DAILY')).toEqual(['RRULE:FREQ=DAILY']);
  });
  test('UNTIL gets exactly one Z', () => {
    expect(transformRruleForGoogle('RRULE:FREQ=DAILY;UNTIL=20210224T235959;INTERVAL=3')).toEqual([
      'RRULE:FREQ=DAILY;UNTIL=20210224T235959Z;INTERVAL=3',
    ]);
    expect(transformRruleForGoogle('RRULE:FREQ=DAILY;UNTIL=20210224T235959Z')).toEqual([
      'RRULE:FREQ=DAILY;UNTIL=20210224T235959Z',
    ]);
  });
});

describe('computeRecurrenceOdooValues', () => {
  // _odoo_values :212-217.
  test('a Google recurrence stores its rrule, google id and calendar', () => {
    expect(
      computeRecurrenceOdooValues(
        { id: 'gid', recurrence: ['RRULE:FREQ=WEEKLY;COUNT=2;BYDAY=MO'] },
        5,
      ),
    ).toEqual({ rrule: 'RRULE:FREQ=WEEKLY;COUNT=2;BYDAY=MO', googleId: 'gid', calendarId: 5 });
  });
});

function basePayload(): GoogleEventPayload {
  return {
    id: null,
    start: { date: null, dateTime: '2020-01-06T08:00:00+00:00' },
    end: { date: null, dateTime: '2020-01-06T09:00:00+00:00' },
    summary: 'coucou',
    description: '',
    location: '',
    guestsCanModify: true,
    organizer: { email: 'me@example.com', self: true },
    attendees: [],
    extendedProperties: { shared: { db_odoo_id: 1 } },
    reminders: { overrides: [], useDefault: false },
  };
}

describe('computeRecurrenceGoogleValues', () => {
  // _google_values :219-244.
  const input = {
    recurrenceId: 7,
    googleId: 'gid',
    isAllday: false,
    eventTimezone: 'Europe/Brussels',
    hasEventUser: true,
    dbname: 'db',
    rrule: 'FREQ=WEEKLY;COUNT=2;BYDAY=MO',
  };
  test('timed recurrences carry the event timezone on both bounds', () => {
    const values = computeRecurrenceGoogleValues(basePayload(), input);
    expect(values.id).toBe('gid');
    expect(values.start).toEqual({
      date: null,
      dateTime: '2020-01-06T08:00:00+00:00',
      timeZone: 'Europe/Brussels',
    });
    expect(values.end.timeZone).toBe('Europe/Brussels');
    expect(values.recurrence).toEqual(['RRULE:FREQ=WEEKLY;COUNT=2;BYDAY=MO']);
    expect(values.extendedProperties).toEqual({ shared: { db_odoo_id: 7 } });
  });
  test('the timezone defaults to UTC, all-day recurrences have none', () => {
    expect(
      computeRecurrenceGoogleValues(basePayload(), { ...input, eventTimezone: null }).start
        .timeZone,
    ).toBe('Etc/UTC');
    const allday = computeRecurrenceGoogleValues(
      { ...basePayload(), start: { date: '2020-01-06', dateTime: null } },
      { ...input, isAllday: true },
    );
    expect(allday.start.timeZone).toBeUndefined();
  });
  test('recurrences without organizer use private properties', () => {
    expect(
      computeRecurrenceGoogleValues(basePayload(), { ...input, hasEventUser: false })
        .extendedProperties,
    ).toEqual({ private: { db_odoo_id: 7 } });
  });
});

describe('shouldRecreateRecurrence', () => {
  // _write_from_google :146-172.
  const old = {
    start: new Date('2021-02-15T08:00:00Z'),
    stop: new Date('2021-02-15T10:00:00Z'),
    allday: false,
  };
  test('a changed truthy time field recreates the recurrence', () => {
    expect(
      shouldRecreateRecurrence(old, { start: new Date('2021-02-22T08:00:00Z'), allday: false }),
    ).toBe(true);
    expect(shouldRecreateRecurrence(old, { start: old.start, stop: old.stop, allday: false })).toBe(
      false,
    );
  });
  test('a cleared field does not count, and neither does a missing base', () => {
    expect(shouldRecreateRecurrence(old, { allday: false })).toBe(false);
    expect(
      shouldRecreateRecurrence(null, { start: new Date('2021-03-01T08:00:00Z'), allday: false }),
    ).toBe(false);
  });
  test('an all-day change from false to true recreates', () => {
    expect(shouldRecreateRecurrence(old, { start: old.start, stop: old.stop, allday: true })).toBe(
      true,
    );
  });
});

describe('computeRecurrenceWriteValues', () => {
  // the else branch :167-172.
  test('time fields and google id are dropped, need_sync is stored', () => {
    expect(
      computeRecurrenceWriteValues(
        {
          name: 'new name',
          start: new Date('2021-02-15T08:00:00Z'),
          googleId: 'gid',
          allday: true,
          location: 'Room',
        },
        new Set(['start', 'allday']),
      ),
    ).toEqual({ name: 'new name', location: 'Room', need_sync: false });
  });
});

describe('planRecurrenceWrite', () => {
  // _write_from_google :146-172 branch structure.
  const old = { start: new Date('2021-02-15T08:00:00Z'), stop: null, allday: false };
  test('recreating always reapplies', () => {
    expect(
      planRecurrenceWrite({
        oldBaseValues: old,
        newEventValues: { start: new Date('2021-02-22T08:00:00Z') },
        timeFields: new Set(['start']),
        rruleChanged: false,
      }),
    ).toEqual({ recreate: true, applyRecurrence: true, writeValues: null });
  });
  test('otherwise a rule change reapplies after the write', () => {
    expect(
      planRecurrenceWrite({
        oldBaseValues: old,
        newEventValues: { name: 'n' },
        timeFields: new Set(['start']),
        rruleChanged: false,
      }),
    ).toEqual({
      recreate: false,
      applyRecurrence: false,
      writeValues: { name: 'n', need_sync: false },
    });
    expect(
      planRecurrenceWrite({
        oldBaseValues: old,
        newEventValues: { name: 'n' },
        timeFields: new Set<string>(),
        rruleChanged: true,
      }).applyRecurrence,
    ).toBe(true);
  });
});

describe('planRecurrenceAttendeeUpdates', () => {
  // the attendee half of _write_from_google :109-145.
  const base = {
    googleAttendees: [],
    existingAttendees: [],
    partners: [],
    currentUserPartnerId: 1,
    organizerPartnerIds: [],
  };
  test('an existing raw email gets its state updated', () => {
    const plan = planRecurrenceAttendeeUpdates({
      ...base,
      googleAttendees: [
        {
          email: 'a@example.com',
          emailNormalized: 'a@example.com',
          responseStatus: 'accepted',
          self: false,
          displayName: null,
        },
      ],
      existingAttendees: [
        { id: 4, email: 'a@example.com', emailNormalized: 'a@example.com', partnerId: 8 },
      ],
    });
    expect(plan.stateUpdates).toEqual([{ attendeeId: 4, state: 'accepted' }]);
    expect(plan.creates).toEqual([]);
  });
  test('new attendees resolve partners like the event commands', () => {
    const plan = planRecurrenceAttendeeUpdates({
      ...base,
      googleAttendees: [
        {
          email: 'b@example.com',
          emailNormalized: 'b@example.com',
          responseStatus: null,
          self: false,
          displayName: 'Bee',
        },
        {
          email: 'me@example.com',
          emailNormalized: 'me@example.com',
          responseStatus: 'accepted',
          self: true,
          displayName: null,
        },
      ],
      partners: [{ id: 9, name: null, email: 'b@example.com', emailNormalized: 'b@example.com' }],
    });
    expect(plan.creates).toEqual([
      { state: null, partnerId: 9 },
      { state: 'accepted', partnerId: 1 },
    ]);
    expect(plan.partnerNameUpdates).toEqual([{ partnerId: 9, name: 'Bee' }]);
  });
  test('removed attendees unlink their partner except organizers', () => {
    const plan = planRecurrenceAttendeeUpdates({
      ...base,
      existingAttendees: [
        { id: 4, email: 'old@example.com', emailNormalized: 'old@example.com', partnerId: 8 },
        { id: 5, email: 'boss@example.com', emailNormalized: 'boss@example.com', partnerId: 2 },
      ],
      organizerPartnerIds: [2],
    });
    expect(plan.partnerUnlinks).toEqual([8]);
  });
});

describe('RECURRENCE_GOOGLE_SYNCED_FIELDS', () => {
  // _get_google_synced_fields :77-79.
  test('only the rule is synced', () => {
    expect([...RECURRENCE_GOOGLE_SYNCED_FIELDS]).toEqual(['rrule']);
  });
});
