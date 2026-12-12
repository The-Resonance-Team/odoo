import { describe, expect, test } from 'bun:test';

import type { CalendarMembership } from '../index';
import {
  computeCalendarIds,
  computePrimaryCalendar,
  computePrimaryCalendarCreateValues,
  computeSelectedCalendarPartnerIds,
  computeSystrayCalendarEventDomain,
  computeSystrayDateBounds,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/res_users.py
//   _compute_primary_calendar :20-24, _compute_calendar_ids :26-34,
//   _generate_primary_calendar :45-60, get_selected_calendars_partner_ids :62-79,
//   _systray_get_calendar_event_domain :92-153.
// Odoo cases: test_res_users_calendars.py (primary/owned/writable calendars),
// test_res_users.py :8 (default privacy), test_notification_event_timezone
// (test_event_notifications.py:652).

function membership(overrides: Partial<CalendarMembership>): CalendarMembership {
  return {
    userId: 1,
    calendarId: 10,
    isPrimary: false,
    accessRole: 'reader',
    ...overrides,
  };
}

describe('computePrimaryCalendar', () => {
  // _compute_primary_calendar :20-24.
  test('the primary owner membership wins', () => {
    expect(
      computePrimaryCalendar([
        membership({ calendarId: 5, isPrimary: true, accessRole: 'owner' }),
        membership({ calendarId: 6, isPrimary: true, accessRole: 'reader' }),
        membership({ calendarId: 7, isPrimary: false, accessRole: 'owner' }),
      ]),
    ).toBe(5);
  });
  test('no primary owner leaves it empty', () => {
    expect(computePrimaryCalendar([])).toBeNull();
    expect(
      computePrimaryCalendar([membership({ isPrimary: true, accessRole: 'writer' })]),
    ).toBeNull();
  });
});

describe('computeCalendarIds', () => {
  // _compute_calendar_ids :26-34.
  test('all, owned and writable calendars per user', () => {
    const memberships = [
      membership({ userId: 1, calendarId: 10, isPrimary: true, accessRole: 'owner' }),
      membership({ userId: 1, calendarId: 20, accessRole: 'writer' }),
      membership({ userId: 1, calendarId: 30, accessRole: 'reader' }),
      membership({ userId: 2, calendarId: 40, isPrimary: true, accessRole: 'owner' }),
    ];
    expect(computeCalendarIds(memberships, [1, 2])).toEqual(
      new Map([
        [1, { calendarIds: [10, 20, 30], ownedCalendarIds: [10], writableCalendarIds: [10, 20] }],
        [2, { calendarIds: [40], ownedCalendarIds: [40], writableCalendarIds: [40] }],
      ]),
    );
  });
  test('a user without membership has empty sets', () => {
    expect(computeCalendarIds([], [3])).toEqual(
      new Map([[3, { calendarIds: [], ownedCalendarIds: [], writableCalendarIds: [] }]]),
    );
  });
});

describe('computePrimaryCalendarCreateValues', () => {
  // _generate_primary_calendar :45-60 and test_res_users.py:8-53: the privacy
  // comes from calendar.default_privacy, defaulting to public.
  const users = [
    { id: 1, displayName: 'Alice' },
    { id: 2, displayName: 'Bob' },
  ];
  test('the config default is public', () => {
    expect(computePrimaryCalendarCreateValues(users, null)[0]).toEqual({
      name: 'Alice',
      calendarDefaultPrivacy: 'public',
      calendarUserIds: [
        {
          userId: 1,
          isPrimary: true,
          accessRole: 'owner',
          isFilterActive: true,
          isFilterChecked: true,
          name: 'Alice',
        },
      ],
    });
  });
  test('a configured privacy is copied', () => {
    expect(
      computePrimaryCalendarCreateValues(users, 'private').map(
        (values) => values.calendarDefaultPrivacy,
      ),
    ).toEqual(['private', 'private']);
  });
});

describe('computeSelectedCalendarPartnerIds', () => {
  // get_selected_calendars_partner_ids :62-79.
  test('the user partner is appended by default', () => {
    expect(
      computeSelectedCalendarPartnerIds({ filterPartnerIds: [3, 4], userPartnerId: 7 }),
    ).toEqual([3, 4, 7]);
  });
  test('includeUser false keeps only the filters', () => {
    expect(
      computeSelectedCalendarPartnerIds({
        filterPartnerIds: [3, 4],
        userPartnerId: 7,
        includeUser: false,
      }),
    ).toEqual([3, 4]);
  });
  test('a missing user partner is not appended', () => {
    expect(
      computeSelectedCalendarPartnerIds({ filterPartnerIds: [3], userPartnerId: null }),
    ).toEqual([3]);
  });
});

describe('computeSystrayDateBounds', () => {
  // _systray_get_calendar_event_domain :92-153, replayed from
  // test_notification_event_timezone :652.
  test('Brussels at 17:30 UTC has the local day ending at 22:59:59.999 UTC', () => {
    const bounds = computeSystrayDateBounds(new Date('2023-11-15T17:30:00Z'), 'Europe/Brussels');
    expect(bounds.startDate).toBe('2023-11-15');
    expect(bounds.stopUtc.toISOString()).toBe('2023-11-15T22:59:59.999Z');
  });
  test('Lima at 23:30 UTC is still the 15th locally', () => {
    const bounds = computeSystrayDateBounds(new Date('2023-11-15T23:30:00Z'), 'America/Lima');
    expect(bounds.startDate).toBe('2023-11-15');
    expect(bounds.stopUtc.toISOString()).toBe('2023-11-16T04:59:59.999Z');
  });
  test('Manila at 16:00 UTC is already the 16th locally', () => {
    const bounds = computeSystrayDateBounds(new Date('2023-11-15T16:00:00Z'), 'Asia/Manila');
    expect(bounds.startDate).toBe('2023-11-16');
    expect(bounds.stopUtc.toISOString()).toBe('2023-11-16T15:59:59.999Z');
  });
  test('without a timezone the day is the UTC day', () => {
    const bounds = computeSystrayDateBounds(new Date('2023-11-15T17:30:00Z'), null);
    expect(bounds.startDate).toBe('2023-11-15');
    expect(bounds.stopUtc.toISOString()).toBe('2023-11-15T23:59:59.999Z');
  });
});

describe('computeSystrayCalendarEventDomain', () => {
  // _systray_get_calendar_event_domain :92-153.
  test('the domain has a reminder, the attendee and today bounds', () => {
    const bounds = computeSystrayDateBounds(new Date('2023-11-15T17:30:00Z'), 'Europe/Brussels');
    expect(computeSystrayCalendarEventDomain({ bounds, attendeeIds: [11, 12] })).toEqual([
      '&',
      '&',
      ['alarm_ids', '!=', null],
      ['attendee_ids', 'in', [11, 12]],
      '|',
      '&',
      ['allday', '=', true],
      ['start_date', '=', '2023-11-15'],
      '&',
      '|',
      ['start', '>=', '2023-11-15 17:30:00'],
      ['stop', '>=', '2023-11-15 17:30:00'],
      ['start', '<=', '2023-11-15 22:59:59'],
    ]);
  });
});
