import { describe, expect, test } from 'bun:test';

import type { OdooEventValuesInput } from '../index';
import { computeGoogleEventTimes, computeOdooEventValues } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _odoo_values :174-253. Cases replayed from test_new_google_event
//   (test_sync_google2odoo.py:133-175), test_new_google_allday_event (:177-198)
//   and the owner/calendar rules in _odoo_values.

function input(overrides: Partial<OdooEventValuesInput> = {}): OdooEventValuesInput {
  return {
    googleEvent: {
      id: 'google-id',
      summary: 'Event',
      start: { dateTime: '2020-01-13T16:55:00+01:00', timeZone: 'Europe/Brussels' },
      end: { dateTime: '2020-01-13T19:55:00+01:00', timeZone: 'Europe/Brussels' },
    },
    calendar: {
      id: 10,
      isPrimary: true,
      ownerId: 1,
      hasPrimaryCalendarUser: true,
      googlePath: 'primary',
    },
    relatedEvent: { exists: false, name: null, start: null, stop: null },
    ownerId: 1,
    currentUserId: 1,
    attendeeIds: [],
    partnerIds: [],
    alarmIds: [],
    ...overrides,
  };
}

describe('computeGoogleEventTimes', () => {
  // _odoo_values :242-253.
  test('a dateTime is converted to naive UTC', () => {
    // test_new_google_event: start 15:55 UTC, stop 18:55 UTC.
    const times = computeGoogleEventTimes(
      { dateTime: '2020-01-13T16:55:00+01:00' },
      { dateTime: '2020-01-13T19:55:00+01:00' },
    );
    expect(times.allday).toBe(false);
    expect(times.start.toISOString()).toBe('2020-01-13T15:55:00.000Z');
    expect(times.stop.toISOString()).toBe('2020-01-13T18:55:00.000Z');
  });
  test('a date is an 08:00 start and an 18:00 exclusive-end stop', () => {
    // test_new_google_allday_event: 2020-01-13 to 2020-01-14 is one all-day day.
    const times = computeGoogleEventTimes({ date: '2020-01-13' }, { date: '2020-01-14' });
    expect(times.allday).toBe(true);
    expect(times.start.toISOString()).toBe('2020-01-13T08:00:00.000Z');
    expect(times.stop.toISOString()).toBe('2020-01-13T18:00:00.000Z');
  });
  test('an inclusive old end date falls back to the end day 18:00', () => {
    const times = computeGoogleEventTimes({ date: '2020-01-13' }, { date: '2020-01-13' });
    expect(times.start.toISOString()).toBe('2020-01-13T08:00:00.000Z');
    expect(times.stop.toISOString()).toBe('2020-01-13T18:00:00.000Z');
  });
});

describe('computeOdooEventValues', () => {
  test('a cancelled Google event only archives', () => {
    const values = computeOdooEventValues(input({ googleEvent: { id: 'x', status: 'cancelled' } }));
    expect(values).toEqual({ active: false });
  });

  test('the standard values of a timed event', () => {
    const values = computeOdooEventValues(input());
    expect(values).toMatchObject({
      name: 'Event',
      description: null,
      location: null,
      privacy: null,
      recurrency: false,
      showAs: 'busy',
      guestsReadonly: true,
      allday: false,
      userId: 1,
      calendarId: 10,
      lastGoogleCalendarSyncPath: 'primary',
      googleId: 'google-id',
      attendeeIds: [],
      partnerIds: [],
      alarmIds: [],
    });
    expect(values.start?.toISOString()).toBe('2020-01-13T15:55:00.000Z');
    expect(values.stop?.toISOString()).toBe('2020-01-13T18:55:00.000Z');
    expect(values.videocallLocation).toBeUndefined();
    expect(values.followRecurrence).toBeUndefined();
  });

  test('name falls back to the related event then to (No title)', () => {
    const related = { exists: true, name: 'Stored name', start: null, stop: null };
    expect(
      computeOdooEventValues(input({ googleEvent: { id: 'x' }, relatedEvent: related })).name,
    ).toBe('Stored name');
    expect(computeOdooEventValues(input({ googleEvent: { id: 'x' } })).name).toBe('(No title)');
  });

  test('the description is passed through the sanitizer', () => {
    const values = computeOdooEventValues(
      input({
        googleEvent: { id: 'x', description: '<b>Hello</b>' },
        sanitizeHtml: (html) => html.replaceAll('<', '&lt;'),
      }),
    );
    expect(values.description).toBe('&lt;b>Hello&lt;/b>');
  });

  test('an available event is free, a visible one keeps its privacy', () => {
    const values = computeOdooEventValues(
      input({
        googleEvent: { id: 'x', transparency: 'transparent', visibility: 'public' },
      }),
    );
    expect(values.showAs).toBe('free');
    expect(values.privacy).toBe('public');
  });

  test('the meeting url becomes the videocall location', () => {
    const values = computeOdooEventValues(
      input({
        googleEvent: {
          id: 'x',
          conferenceData: {
            entryPoints: [{ entryPointType: 'video', uri: 'https://meet.google.com/abc' }],
          },
        },
      }),
    );
    expect(values.videocallLocation).toBe('https://meet.google.com/abc');
  });

  test('guests can modify when Google allows it', () => {
    expect(
      computeOdooEventValues(input({ googleEvent: { id: 'x', guestsCanModify: true } }))
        .guestsReadonly,
    ).toBe(false);
  });

  describe('user assignment', () => {
    // _odoo_values :225-240.
    test('the Google owner wins', () => {
      expect(computeOdooEventValues(input({ ownerId: 5 })).userId).toBe(5);
    });
    test('a secondary calendar falls back to its owner', () => {
      const values = computeOdooEventValues(
        input({
          ownerId: null,
          calendar: {
            id: 10,
            isPrimary: false,
            ownerId: 9,
            hasPrimaryCalendarUser: false,
            googlePath: 'cal',
          },
        }),
      );
      expect(values.userId).toBe(9);
    });
    test('a new non recurrent event is explicitly unassigned', () => {
      const values = computeOdooEventValues(input({ ownerId: null }));
      expect(Object.hasOwn(values, 'userId')).toBe(true);
      expect(values.userId).toBeNull();
    });
    test('an existing or recurrent event keeps the default assignment', () => {
      const related = { exists: true, name: 'n', start: null, stop: null };
      expect(
        Object.hasOwn(
          computeOdooEventValues(input({ ownerId: null, relatedEvent: related })),
          'userId',
        ),
      ).toBe(false);
      const recurrent = {
        id: 'x',
        recurrence: ['RRULE:FREQ=DAILY'],
      };
      expect(
        Object.hasOwn(
          computeOdooEventValues(input({ ownerId: null, googleEvent: recurrent })),
          'userId',
        ),
      ).toBe(false);
    });
  });

  describe('calendar assignment', () => {
    // _odoo_values :225-240.
    test('a primary calendar is not assigned to another organizer', () => {
      const values = computeOdooEventValues(input({ currentUserId: 3, ownerId: 1 }));
      expect(values.calendarId).toBeUndefined();
      expect(values.lastGoogleCalendarSyncPath).toBeUndefined();
    });
    test('the owner assigns the primary calendar', () => {
      expect(computeOdooEventValues(input()).calendarId).toBe(10);
    });
    test('a secondary calendar is always assigned', () => {
      const values = computeOdooEventValues(
        input({
          currentUserId: 3,
          ownerId: 1,
          calendar: {
            id: 10,
            isPrimary: false,
            ownerId: 1,
            hasPrimaryCalendarUser: true,
            googlePath: 'cal',
          },
        }),
      );
      expect(values.calendarId).toBe(10);
      expect(values.lastGoogleCalendarSyncPath).toBe('cal');
    });
  });

  test('recurrences get no google id, instances get a follow flag', () => {
    const master = computeOdooEventValues(
      input({ googleEvent: { id: 'series', recurrence: ['RRULE:FREQ=DAILY'] } }),
    );
    expect(master.googleId).toBeUndefined();
    expect(master.followRecurrence).toBeUndefined();
    const moved = computeOdooEventValues(
      input({
        googleEvent: {
          id: 'series_20200113T080000Z',
          recurringEventId: 'series',
          originalStartTime: { dateTime: '2020-01-13T08:00:00Z' },
          start: { dateTime: '2020-01-14T08:00:00Z' },
          end: { dateTime: '2020-01-14T09:00:00Z' },
        },
      }),
    );
    expect(moved.followRecurrence).toBe(false);
    expect(moved.recurrency).toBe(true);
  });

  test('start and stop are only written when they changed', () => {
    const related = {
      exists: true,
      name: 'n',
      start: new Date('2020-01-13T15:55:00Z'),
      stop: new Date('2020-01-13T18:55:00Z'),
    };
    const unchanged = computeOdooEventValues(input({ relatedEvent: related }));
    expect(unchanged.start).toBeUndefined();
    expect(unchanged.stop).toBeUndefined();
    const changed = computeOdooEventValues(
      input({ relatedEvent: { ...related, start: new Date('2020-01-13T15:00:00Z') } }),
    );
    expect(changed.start?.toISOString()).toBe('2020-01-13T15:55:00.000Z');
    expect(changed.stop).toBeUndefined();
  });
});
