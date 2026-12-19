// Pure ports of the Google Calendar user and settings synchronization state.
// Sources (pinned 67611077d3ee):
//   odoo-old/addons/google_calendar/models/res_users.py
//   odoo-old/addons/google_calendar/models/res_users_settings.py
//   odoo-old/addons/google_calendar/utils/google_calendar_service.py
// Token refreshes, searches, writes and API calls stay in the caller;
// docs/diff/google-calendar.md maps every method.

export type GoogleSyncStatus = 'sync_active' | 'sync_paused' | 'sync_stopped';

export interface GoogleSyncStatusInput {
  /** `google_calendar_sync_paused` system parameter. */
  readonly isPaused: boolean;
  readonly hasRefreshToken: boolean;
  readonly stopped: boolean;
}

/**
 * `_get_google_sync_status` (res_users.py:38-47): paused wins, then a refresh
 * token with sync not stopped is active, then stopped; the default is active.
 */
export function computeGoogleSyncStatus(input: GoogleSyncStatusInput): GoogleSyncStatus {
  if (input.isPaused) {
    return 'sync_paused';
  }
  if (input.hasRefreshToken && !input.stopped) {
    return 'sync_active';
  }
  if (input.stopped) {
    return 'sync_stopped';
  }
  return 'sync_active';
}

/**
 * `is_google_calendar_synced` (res_users.py:233-238): a token and an active
 * synchronization.
 */
export function isGoogleCalendarSynced(input: {
  readonly hasToken: boolean;
  readonly status: GoogleSyncStatus;
}): boolean {
  return Boolean(input.hasToken) && input.status === 'sync_active';
}

/**
 * `_check_pending_odoo_records` (res_users.py:49-55): only an active sync with
 * pending events or recurrences runs the Odoo-to-Google pass.
 */
export function checkPendingOdooRecords(input: {
  readonly status: GoogleSyncStatus;
  readonly pendingEvents: boolean;
  readonly pendingRecurrences: boolean;
}): boolean {
  if (input.status !== 'sync_active') {
    return false;
  }
  return input.pendingEvents || input.pendingRecurrences;
}

export type GoogleCalendarSyncStatus = GoogleSyncStatus | 'missing_credentials';

/**
 * `check_synchronization_status` (res_users.py:284-293): without credentials
 * the status is missing_credentials; an active status without refresh token
 * is reported as stopped.
 */
export function computeGoogleCalendarSynchronizationStatus(input: {
  readonly hasCredentials: boolean;
  readonly status: GoogleSyncStatus;
  readonly hasRefreshToken: boolean;
}): GoogleCalendarSyncStatus {
  if (!input.hasCredentials) {
    return 'missing_credentials';
  }
  if (input.status === 'sync_active' && !input.hasRefreshToken) {
    return 'sync_stopped';
  }
  return input.status;
}

/**
 * `_has_any_active_synchronization` (res_users.py:295-307): Google is active
 * when its status is active, else the base answer.
 */
export function hasAnyActiveSynchronization(input: {
  readonly googleStatus: GoogleCalendarSyncStatus;
  readonly baseActive: boolean;
}): boolean {
  return input.googleStatus === 'sync_active' || input.baseActive;
}

/**
 * `_compute_calendar_ids` (res_users.py:27-31): the writable calendars hide
 * pending imports until the user enables their sync.
 */
export function computeWritableCalendarIds(
  baseWritableIds: readonly number[],
  importPendingIds: readonly number[],
): number[] {
  const pending = new Set(importPendingIds);
  return baseWritableIds.filter((id) => !pending.has(id));
}

export interface StopSyncCalendar {
  readonly id: number;
  readonly isImportPending: boolean;
  readonly calendarUserCount: number;
}

/**
 * `stop_google_synchronization` (res_users.py:240-252): pending calendars
 * belonging to this user alone are unlinked. The token clears and the sync
 * token resets are caller writes.
 */
export function planStopSynchronization(calendars: readonly StopSyncCalendar[]): {
  readonly unlinkCalendarIds: readonly number[];
} {
  return {
    unlinkCalendarIds: calendars
      .filter((calendar) => calendar.isImportPending && calendar.calendarUserCount <= 1)
      .map((calendar) => calendar.id),
  };
}

/** `_get_fields_blacklist` (res_users_settings.py:27-37): Google fields hidden from session_info. */
export const GOOGLE_SETTINGS_FIELDS_BLACKLIST: readonly string[] = [
  'google_account_email',
  'google_calendar_rtoken',
  'google_calendar_token',
  'google_calendar_token_validity',
  'google_calendar_sync_token',
  'google_synchronization_stopped',
];

/** `_get_fields_blacklist`: the base fields plus the Google ones. */
export function computeSettingsFieldsBlacklist(base: readonly string[]): readonly string[] {
  return [...base, ...GOOGLE_SETTINGS_FIELDS_BLACKLIST];
}

export interface GoogleAuthTokenValuesInput {
  readonly accessToken: string | null;
  readonly refreshToken: string | null;
  /** Token lifetime in seconds; 0 or null stores no validity. */
  readonly ttl: number | null;
  readonly now: Date;
  /** `_get_email_from_google(access_token)`, a network call done by the caller. */
  readonly accountEmail: string | null;
}

export interface GoogleAuthTokenValues {
  readonly refreshToken: string | null;
  readonly accessToken: string | null;
  readonly tokenValidity: Date | null;
  readonly accountEmail: string | null;
}

/**
 * `_set_google_auth_tokens` (res_users_settings.py:39-45): store the tokens,
 * the validity as now + ttl when a ttl is given, and the account email when
 * there is an access token.
 */
export function computeGoogleAuthTokenValues(
  input: GoogleAuthTokenValuesInput,
): GoogleAuthTokenValues {
  return {
    refreshToken: input.refreshToken,
    accessToken: input.accessToken,
    tokenValidity: input.ttl ? new Date(input.now.getTime() + input.ttl * 1000) : null,
    accountEmail: input.accessToken ? input.accountEmail : null,
  };
}

/** `_google_calendar_authenticated` (res_users_settings.py:47-49). */
export function isGoogleCalendarAuthenticated(hasRefreshToken: boolean): boolean {
  return hasRefreshToken;
}

/**
 * `_is_google_calendar_valid` (res_users_settings.py:51-53): a validity at
 * least one minute in the future.
 */
export function isGoogleCalendarValid(validity: Date | null, now: Date): boolean {
  if (!validity) {
    return false;
  }
  return validity.getTime() >= now.getTime() + 60_000;
}

/**
 * `_sync_google_calendar_filter_remote_events` (res_users.py:182-186): Google
 * birthday events are ignored.
 */
export function filterRemoteEvents<T extends { readonly eventType?: string | null }>(
  events: readonly T[],
): T[] {
  return events.filter((event) => event.eventType !== 'birthday');
}

/** `_has_setup_credentials` (res_users.py:267-273): a client id and secret. */
export function computeCalendarCredentials(input: {
  readonly clientId: string | null;
  readonly clientSecret: string | null;
}): boolean {
  return Boolean(input.clientId && input.clientSecret);
}

/** `is_authorized` (google_calendar_service.py:205-206): a refresh token and sync not stopped. */
export function isGoogleServiceAuthorized(input: {
  readonly hasRefreshToken: boolean;
  readonly stopped: boolean;
}): boolean {
  return input.hasRefreshToken && !input.stopped;
}

/**
 * `_get_google_calendar_token` refresh decision (res_users.py:32-36): refresh
 * only when a refresh token exists and the access token is not valid.
 */
export function shouldRefreshGoogleToken(hasRefreshToken: boolean, isTokenValid: boolean): boolean {
  return hasRefreshToken && !isTokenValid;
}
