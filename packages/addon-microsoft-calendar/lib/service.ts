// Pure ports of Microsoft Calendar service decisions.
// Source: odoo-old/addons/microsoft_calendar/utils/microsoft_calendar.py (pinned 67611077d3ee).
// HTTP transport, token refresh and API calls stay in the caller.

/** The Microsoft Graph calendar OAuth scope used by Odoo. */
export const MICROSOFT_CALENDAR_SCOPE =
  'offline_access openid profile email User.Read Calendars.ReadWrite';

/** Full-sync required error codes from Graph delta. */
export const FULL_SYNC_REQUIRED_CODES = ['fullSyncRequired', 'SyncStateNotFound'] as const;

/**
 * _check_full_sync_required (utils/microsoft_calendar.py:96-100): true when
 * Graph returns an error code indicating delta state is invalid.
 */
export function isFullSyncRequired(errorCode: string | null | undefined): boolean {
  if (!errorCode) {
    return false;
  }
  return FULL_SYNC_REQUIRED_CODES.some((code) => errorCode.includes(code));
}

/**
 * is_authorized (utils/microsoft_calendar.py:199-200): has refresh token and
 * synchronization is not stopped.
 */
export function isMicrosoftServiceAuthorized(input: {
  readonly hasRefreshToken: boolean;
  readonly synchronizationStopped: boolean;
}): boolean {
  return input.hasRefreshToken && !input.synchronizationStopped;
}

export const DEFAULT_MICROSOFT_SYNC_RANGE_DAYS = 365;

export function computeSyncRangeWindow(
  now: Date,
  dayRangeDays: number | null | undefined,
): {
  readonly startDateTime: string;
  readonly endDateTime: string;
} {
  const dayRange = dayRangeDays || DEFAULT_MICROSOFT_SYNC_RANGE_DAYS;
  const start = new Date(now.getTime() - dayRange * 24 * 60 * 60 * 1000);
  const end = new Date(now.getTime() + dayRange * 2 * 24 * 60 * 60 * 1000);
  return {
    startDateTime: start.toISOString().slice(0, 19) + 'Z',
    endDateTime: end.toISOString().slice(0, 19) + 'Z',
  };
}

/** ANSWER action names accepted by Graph /events/{id}/{action}. */
export const MICROSOFT_ANSWER_ACTIONS = ['accept', 'decline', 'tentativelyAccept'] as const;
export type MicrosoftAnswerAction = (typeof MICROSOFT_ANSWER_ACTIONS)[number];
