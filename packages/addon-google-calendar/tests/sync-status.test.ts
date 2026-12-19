import { describe, expect, test } from 'bun:test';

import { computeGoogleAuthState, computeSyncDataStatus, getCalendarScope } from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   utils/google_calendar_service.py _get_calendar_scope :208-210 and
//   _google_authentication_url :212-227,
//   controllers/main.py google_calendar_sync_data :17-73.

describe('getCalendarScope', () => {
  test('read-write and read-only scopes', () => {
    expect(getCalendarScope()).toBe(
      'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar',
    );
    expect(getCalendarScope(true)).toBe(
      'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.readonly',
    );
  });
});

describe('computeGoogleAuthState', () => {
  test('the state JSON keeps the Odoo key order', () => {
    expect(
      computeGoogleAuthState({
        dbname: 'db',
        fromUrl: 'https://odoo.test/calendar',
        databaseUuid: 'uuid-1',
      }),
    ).toBe('{"d":"db","s":"calendar","f":"https://odoo.test/calendar","u":"uuid-1"}');
  });
});

describe('computeSyncDataStatus', () => {
  // google_calendar_sync_data :17-73.
  const base = {
    model: 'calendar.event',
    hasClientId: true,
    isAuthorized: true,
    syncFailed: false,
    needRefresh: false,
    newCalendars: false,
    syncStatus: 'sync_active' as const,
  };
  test('another model is a plain success', () => {
    expect(computeSyncDataStatus({ ...base, model: 'calendar.alarm' })).toEqual({
      status: 'success',
    });
  });
  test('configuration and authorization come first', () => {
    expect(computeSyncDataStatus({ ...base, hasClientId: false })).toEqual({
      status: 'need_config_from_admin',
    });
    expect(computeSyncDataStatus({ ...base, isAuthorized: false })).toEqual({
      status: 'need_auth',
    });
  });
  test('a failed request is reported', () => {
    expect(computeSyncDataStatus({ ...base, syncFailed: true })).toEqual({ status: 'sync_failed' });
  });
  test('a refresh is flagged when Google brought changes', () => {
    expect(computeSyncDataStatus({ ...base, needRefresh: true, newCalendars: true })).toEqual({
      status: 'need_refresh',
      newCalendars: true,
    });
  });
  test('without refresh a paused or stopped sync reports its state', () => {
    expect(computeSyncDataStatus({ ...base, syncStatus: 'sync_paused' })).toEqual({
      status: 'sync_paused',
    });
    expect(computeSyncDataStatus({ ...base, syncStatus: 'sync_stopped' })).toEqual({
      status: 'sync_stopped',
    });
  });
  test('an active sync without refresh has no new Google event', () => {
    expect(computeSyncDataStatus(base)).toEqual({
      status: 'no_new_event_from_google',
      newCalendars: false,
    });
  });
});
