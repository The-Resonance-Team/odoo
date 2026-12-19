import { describe, expect, test } from 'bun:test';

import {
  checkPendingOdooRecords,
  computeCalendarCredentials,
  computeGoogleAuthTokenValues,
  computeGoogleCalendarSynchronizationStatus,
  computeGoogleSyncStatus,
  computeSettingsFieldsBlacklist,
  computeWritableCalendarIds,
  filterRemoteEvents,
  GOOGLE_SETTINGS_FIELDS_BLACKLIST,
  hasAnyActiveSynchronization,
  isGoogleCalendarAuthenticated,
  isGoogleCalendarSynced,
  isGoogleCalendarValid,
  isGoogleServiceAuthorized,
  planStopSynchronization,
  shouldRefreshGoogleToken,
} from '../index';

// Odoo 20 source (pinned 67611077d3ee):
//   models/res_users.py _compute_calendar_ids :27-31, _get_google_sync_status
//   :38-47, _check_pending_odoo_records :49-55, _sync_google_calendar_filter_remote_events
//   :182-186, is_google_calendar_synced :233-238, stop_google_synchronization
//   :240-252, _has_setup_credentials :267-273, check_synchronization_status
//   :284-293, _has_any_active_synchronization :295-307;
//   models/res_users_settings.py _get_fields_blacklist :27-37,
//   _set_google_auth_tokens :39-45, _google_calendar_authenticated :47-49,
//   _is_google_calendar_valid :51-53;
//   utils/google_calendar_service.py is_authorized :205-206.
// Cases replayed from test_multi_calendar_sync.py test_stop_sync_only_clears_users_calendar_tokens :44.

describe('computeGoogleSyncStatus', () => {
  // _get_google_sync_status :38-47.
  test('paused wins, then an available token, then stopped, else active', () => {
    expect(computeGoogleSyncStatus({ isPaused: true, hasRefreshToken: true, stopped: false })).toBe(
      'sync_paused',
    );
    expect(
      computeGoogleSyncStatus({ isPaused: false, hasRefreshToken: true, stopped: false }),
    ).toBe('sync_active');
    expect(
      computeGoogleSyncStatus({ isPaused: false, hasRefreshToken: false, stopped: true }),
    ).toBe('sync_stopped');
    // Odoo's default status stays active without a token and without stopping.
    expect(
      computeGoogleSyncStatus({ isPaused: false, hasRefreshToken: false, stopped: false }),
    ).toBe('sync_active');
  });
});

describe('sync state decisions', () => {
  test('isGoogleCalendarSynced needs a token and an active status', () => {
    // is_google_calendar_synced :233-238.
    expect(isGoogleCalendarSynced({ hasToken: true, status: 'sync_active' })).toBe(true);
    expect(isGoogleCalendarSynced({ hasToken: true, status: 'sync_paused' })).toBe(false);
    expect(isGoogleCalendarSynced({ hasToken: false, status: 'sync_active' })).toBe(false);
  });
  test('pending records run only on an active sync', () => {
    // _check_pending_odoo_records :49-55.
    expect(
      checkPendingOdooRecords({
        status: 'sync_active',
        pendingEvents: true,
        pendingRecurrences: false,
      }),
    ).toBe(true);
    expect(
      checkPendingOdooRecords({
        status: 'sync_paused',
        pendingEvents: true,
        pendingRecurrences: true,
      }),
    ).toBe(false);
    expect(
      checkPendingOdooRecords({
        status: 'sync_active',
        pendingEvents: false,
        pendingRecurrences: false,
      }),
    ).toBe(false);
  });
  test('the reported status needs credentials and a refresh token', () => {
    // check_synchronization_status :284-293.
    expect(
      computeGoogleCalendarSynchronizationStatus({
        hasCredentials: false,
        status: 'sync_active',
        hasRefreshToken: true,
      }),
    ).toBe('missing_credentials');
    expect(
      computeGoogleCalendarSynchronizationStatus({
        hasCredentials: true,
        status: 'sync_active',
        hasRefreshToken: false,
      }),
    ).toBe('sync_stopped');
    expect(
      computeGoogleCalendarSynchronizationStatus({
        hasCredentials: true,
        status: 'sync_paused',
        hasRefreshToken: true,
      }),
    ).toBe('sync_paused');
    expect(
      computeGoogleCalendarSynchronizationStatus({
        hasCredentials: true,
        status: 'sync_active',
        hasRefreshToken: true,
      }),
    ).toBe('sync_active');
  });
  test('any active synchronization keeps the answer true', () => {
    // _has_any_active_synchronization :295-307.
    expect(hasAnyActiveSynchronization({ googleStatus: 'sync_active', baseActive: false })).toBe(
      true,
    );
    expect(hasAnyActiveSynchronization({ googleStatus: 'sync_paused', baseActive: true })).toBe(
      true,
    );
    expect(hasAnyActiveSynchronization({ googleStatus: 'sync_paused', baseActive: false })).toBe(
      false,
    );
  });
});

describe('calendar membership decisions', () => {
  test('pending imports are hidden from writable calendars', () => {
    // _compute_calendar_ids :27-31.
    expect(computeWritableCalendarIds([1, 2, 3], [2])).toEqual([1, 3]);
  });
  test('stopping the sync unlinks pending calendars owned alone', () => {
    // stop_google_synchronization :240-252, replayed from test_multi_calendar_sync.py:44.
    expect(
      planStopSynchronization([
        { id: 1, isImportPending: true, calendarUserCount: 1 },
        { id: 2, isImportPending: true, calendarUserCount: 2 },
        { id: 3, isImportPending: false, calendarUserCount: 1 },
      ]),
    ).toEqual({ unlinkCalendarIds: [1] });
  });
});

describe('tokens', () => {
  test('the session_info blacklist is the base plus the Google fields', () => {
    // _get_fields_blacklist :27-37.
    expect(GOOGLE_SETTINGS_FIELDS_BLACKLIST).toHaveLength(6);
    expect(computeSettingsFieldsBlacklist(['base'])).toEqual([
      'base',
      ...GOOGLE_SETTINGS_FIELDS_BLACKLIST,
    ]);
  });
  test('auth token values store the ttl validity and the account email', () => {
    // _set_google_auth_tokens :39-45.
    const now = new Date('2020-01-01T00:00:00Z');
    expect(
      computeGoogleAuthTokenValues({
        accessToken: 'access',
        refreshToken: 'refresh',
        ttl: 3600,
        now,
        accountEmail: 'me@example.com',
      }),
    ).toEqual({
      refreshToken: 'refresh',
      accessToken: 'access',
      tokenValidity: new Date('2020-01-01T01:00:00Z'),
      accountEmail: 'me@example.com',
    });
    expect(
      computeGoogleAuthTokenValues({
        accessToken: null,
        refreshToken: null,
        ttl: null,
        now,
        accountEmail: 'me@example.com',
      }),
    ).toEqual({ refreshToken: null, accessToken: null, tokenValidity: null, accountEmail: null });
  });
  test('authentication and validity', () => {
    // _google_calendar_authenticated :47-49, _is_google_calendar_valid :51-53.
    expect(isGoogleCalendarAuthenticated(true)).toBe(true);
    expect(isGoogleCalendarAuthenticated(false)).toBe(false);
    const now = new Date('2020-01-01T00:00:00Z');
    expect(isGoogleCalendarValid(new Date('2020-01-01T00:02:00Z'), now)).toBe(true);
    expect(isGoogleCalendarValid(new Date('2020-01-01T00:00:30Z'), now)).toBe(false);
    expect(isGoogleCalendarValid(null, now)).toBe(false);
  });
});

describe('remote filters and credentials', () => {
  test('birthday events are filtered out', () => {
    // _sync_google_calendar_filter_remote_events :182-186.
    const events = [{ eventType: 'birthday' }, { eventType: 'default' }, {}];
    expect(filterRemoteEvents(events)).toEqual([{ eventType: 'default' }, {}]);
  });
  test('credentials need both a client id and a secret', () => {
    // _has_setup_credentials :267-273.
    expect(computeCalendarCredentials({ clientId: 'id', clientSecret: 's' })).toBe(true);
    expect(computeCalendarCredentials({ clientId: 'id', clientSecret: null })).toBe(false);
  });
  test('authorization needs a refresh token and sync not stopped', () => {
    // is_authorized :205-206.
    expect(isGoogleServiceAuthorized({ hasRefreshToken: true, stopped: false })).toBe(true);
    expect(isGoogleServiceAuthorized({ hasRefreshToken: true, stopped: true })).toBe(false);
    expect(isGoogleServiceAuthorized({ hasRefreshToken: false, stopped: false })).toBe(false);
  });
});

describe('shouldRefreshGoogleToken', () => {
  // _get_google_calendar_token :32-36.
  test('only an expired token with a refresh token is refreshed', () => {
    expect(shouldRefreshGoogleToken(true, false)).toBe(true);
    expect(shouldRefreshGoogleToken(true, true)).toBe(false);
    expect(shouldRefreshGoogleToken(false, false)).toBe(false);
  });
});
