// Pure ports of the Google Calendar OAuth scope/state and the sync-data
// status decision. Sources (pinned 67611077d3ee):
//   odoo-old/addons/google_calendar/utils/google_calendar_service.py
//     _get_calendar_scope :208-210, _google_authentication_url :212-227
//   odoo-old/addons/google_calendar/controllers/main.py
//     google_calendar_sync_data :17-73
// The OAuth round trip, HTTP routing and the URLs/action ids around the
// statuses stay in the caller; docs/diff/google-calendar.md maps them.

import type { GoogleSyncStatus } from './user-sync';

/** `_get_calendar_scope` (google_calendar_service.py:208-210): the OAuth scope. */
export function getCalendarScope(readonly = false): string {
  return `https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar${readonly ? '.readonly' : ''}`;
}

export interface GoogleAuthStateInput {
  readonly dbname: string;
  readonly fromUrl: string;
  /** `ir.config_parameter` `database.uuid` (`get_str`, empty when unset). */
  readonly databaseUuid: string;
}

/**
 * The state payload of `_google_authentication_url`
 * (google_calendar_service.py:212-227): database, service, return url and
 * database uuid, JSON encoded for the OAuth redirect.
 */
export function computeGoogleAuthState(input: GoogleAuthStateInput): string {
  return JSON.stringify({
    d: input.dbname,
    s: 'calendar',
    f: input.fromUrl,
    u: input.databaseUuid,
  });
}

export type SyncDataStatus =
  | 'success'
  | 'need_config_from_admin'
  | 'need_auth'
  | 'sync_failed'
  | 'need_refresh'
  | 'no_new_event_from_google'
  | GoogleSyncStatus;

export interface SyncDataStatusInput {
  readonly model: string;
  readonly hasClientId: boolean;
  readonly isAuthorized: boolean;
  readonly syncFailed: boolean;
  readonly needRefresh: boolean;
  readonly newCalendars: boolean;
  readonly syncStatus: GoogleSyncStatus;
}

export interface SyncDataStatusResult {
  readonly status: SyncDataStatus;
  readonly newCalendars?: boolean;
}

/**
 * The status decision of `google_calendar_sync_data` (controllers/main.py:17-73):
 * only calendar events sync; the admin must configure a client id, the user
 * must authorize, a failed request reports sync_failed, then a paused or
 * stopped sync reports its status and otherwise the refresh flag decides.
 * The URLs and action ids around these statuses stay in the caller.
 */
export function computeSyncDataStatus(input: SyncDataStatusInput): SyncDataStatusResult {
  if (input.model !== 'calendar.event') {
    return { status: 'success' };
  }
  if (!input.hasClientId) {
    return { status: 'need_config_from_admin' };
  }
  if (!input.isAuthorized) {
    return { status: 'need_auth' };
  }
  if (input.syncFailed) {
    return { status: 'sync_failed' };
  }
  if (!input.needRefresh && input.syncStatus !== 'sync_active') {
    return { status: input.syncStatus };
  }
  return {
    status: input.needRefresh ? 'need_refresh' : 'no_new_event_from_google',
    newCalendars: input.newCalendars,
  };
}
