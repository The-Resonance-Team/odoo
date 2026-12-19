import { describe, expect, test } from 'bun:test';

import {
  computeAnyRecordsToSyncDomain,
  computeCalendarSyncDomain,
  computeEventSyncDomain,
  computeFromGoogleIdsDomain,
  computeFullSyncTimeRange,
  computeRecurrenceSyncDomain,
  computeRecordsToSyncDomain,
  computeResetAccountEventDomain,
  computeResetAccountRecurrenceDomain,
} from '../index';

// Odoo 20 sources (pinned 67611077d3ee):
//   models/calendar_event.py _get_sync_domain :156-172,
//   models/google_event_sync.py _get_records_to_sync :405-434 and
//   _check_any_records_to_sync :436-441,
//   models/calendar_recurrence_rule.py _get_sync_domain :204-210,
//   models/calendar_calendar.py _get_sync_domain :236-238,
//   wizard/reset_account.py reset_account :15-25,
//   models/google_sync.py _from_google_ids :39-43.

describe('computeEventSyncDomain', () => {
  // _get_sync_domain :156-172.
  const now = new Date('2020-06-15T12:00:00Z');
  test('the domain uses the +/- day range around now', () => {
    expect(
      computeEventSyncDomain({ userId: 7, writableCalendarIds: [3, 4], now, dayRange: 10 }),
    ).toEqual([
      '|',
      ['partner_ids.user_ids', 'in', [7]],
      ['calendar_id', 'in', [3, 4]],
      ['user_id', '!=', false],
      ['stop', '>', '2020-06-05 12:00:00'],
      ['start', '<', '2020-06-25 12:00:00'],
      '!',
      '&',
      '&',
      ['recurrency', '=', true],
      ['recurrence_id', '!=', false],
      ['follow_recurrence', '=', true],
    ]);
  });
  test('an unset or zero range is 365 days', () => {
    expect(
      computeEventSyncDomain({ userId: 7, writableCalendarIds: [], now, dayRange: null }),
    ).toContainEqual(['stop', '>', '2019-06-16 12:00:00']);
    expect(
      computeEventSyncDomain({ userId: 7, writableCalendarIds: [], now, dayRange: 0 }),
    ).toContainEqual(['start', '<', '2021-06-15 12:00:00']);
  });
});

describe('computeRecordsToSyncDomain', () => {
  // _get_records_to_sync :405-434.
  const syncDomain = [['user_id', '=', 7]] as const;
  test('a reader or free/busy reader calendar syncs nothing', () => {
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: false, accessRole: 'reader' },
        excludedCalendarIds: [],
      }),
    ).toBeNull();
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: false, accessRole: 'freeBusyReader' },
        excludedCalendarIds: [],
      }),
    ).toBeNull();
  });
  test('a full sync of the primary calendar excludes secondary calendars', () => {
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: true, accessRole: 'owner' },
        excludedCalendarIds: [9, 10],
        fullSync: true,
      }),
    ).toEqual([
      ['user_id', '=', 7],
      ['calendar_id', '!=', false],
      ['calendar_id', 'not in', [9, 10]],
    ]);
  });
  test('a secondary calendar only syncs its own events', () => {
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: false, accessRole: 'writer' },
        excludedCalendarIds: [],
        fullSync: true,
      }),
    ).toEqual([
      ['user_id', '=', 7],
      ['calendar_id', '=', 5],
    ]);
  });
  test('an incremental sync keeps unlinked active or pending records', () => {
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: false, accessRole: 'writer' },
        excludedCalendarIds: [],
        activeName: 'active',
      }),
    ).toEqual([
      ['user_id', '=', 7],
      ['calendar_id', '=', 5],
      '|',
      '&',
      ['google_id', '=', false],
      ['active', '=', true],
      ['need_sync', '=', true],
    ]);
    expect(
      computeRecordsToSyncDomain({
        syncDomain: [...syncDomain],
        calendar: { id: 5, isPrimary: false, accessRole: 'writer' },
        excludedCalendarIds: [],
        activeName: null,
      }),
    ).toEqual([
      ['user_id', '=', 7],
      ['calendar_id', '=', 5],
      '|',
      ['google_id', '=', false],
      ['need_sync', '=', true],
    ]);
  });
});

describe('computeAnyRecordsToSyncDomain', () => {
  // _check_any_records_to_sync :436-441.
  test('the pending clause mirrors the records search', () => {
    expect(
      computeAnyRecordsToSyncDomain({ syncDomain: [['user_id', '=', 7]], activeName: 'active' }),
    ).toEqual([
      ['user_id', '=', 7],
      '|',
      '&',
      ['google_id', '=', false],
      ['active', '=', true],
      ['need_sync', '=', true],
    ]);
    expect(computeAnyRecordsToSyncDomain({ syncDomain: [], activeName: null })).toEqual([
      '|',
      ['google_id', '=', false],
      ['need_sync', '=', true],
    ]);
  });
});

describe('other sync domains', () => {
  test('recurrences of a user with a rule', () => {
    // calendar_recurrence_rule.py:204-210.
    expect(computeRecurrenceSyncDomain(7)).toEqual([
      ['calendar_event_ids.user_id', '=', 7],
      ['rrule', '!=', false],
    ]);
  });
  test('calendars where the user is owner or writer', () => {
    // calendar_calendar.py:236-238.
    expect(computeCalendarSyncDomain(7)).toEqual([
      [
        'calendar_user_ids',
        'any',
        [
          ['user_id', '=', 7],
          ['access_role', 'in', ['owner', 'writer']],
        ],
      ],
    ]);
  });
  test('reset account searches owned or organized linked records', () => {
    // reset_account.py:15-25.
    expect(computeResetAccountEventDomain({ ownedCalendarIds: [1, 2], userId: 7 })).toEqual([
      ['google_id', '!=', false],
      '|',
      ['calendar_id', 'in', [1, 2]],
      ['user_id', '=', 7],
    ]);
    expect(computeResetAccountRecurrenceDomain([5, 6])).toEqual([
      ['base_event_id', 'in', [5, 6]],
      ['google_id', '!=', false],
    ]);
  });
  test('an empty google id list browses instead of searching', () => {
    // google_sync.py:39-43.
    expect(computeFromGoogleIdsDomain([])).toBeNull();
    expect(computeFromGoogleIdsDomain(['a', 'b'])).toEqual([['google_id', 'in', ['a', 'b']]]);
  });
});

describe('computeFullSyncTimeRange', () => {
  // google_calendar_service.py:108-115.
  test('the range is +/- dayRange around now, RFC3339 UTC', () => {
    expect(computeFullSyncTimeRange(new Date('2020-06-15T12:00:00Z'), 10)).toEqual({
      timeMin: '2020-06-05T12:00:00Z',
      timeMax: '2020-06-25T12:00:00Z',
    });
    expect(computeFullSyncTimeRange(new Date('2020-06-15T12:00:00Z'), null)).toEqual({
      timeMin: '2019-06-16T12:00:00Z',
      timeMax: '2021-06-15T12:00:00Z',
    });
  });
});
