// Pure ports of the google.event.sync and calendar.event synchronization
// decisions. Source: odoo-old/addons/google_calendar/models/google_event_sync.py
// and models/calendar_event.py (pinned 67611077d3ee). Searches, writes,
// post-commit API calls and recordsets stay in the caller;
// docs/diff/google-calendar.md maps every method.

/** Odoo field values written by the caller, keyed by Odoo field name. */
export type OdooValues = Readonly<Record<string, unknown>>;

/**
 * `calendar.event._get_google_synced_fields` (calendar_event.py:57-60): the
 * fields whose change marks an event to be re-synchronized.
 */
export const GOOGLE_SYNCED_FIELDS: ReadonlySet<string> = new Set([
  'name',
  'description',
  'allday',
  'start',
  'date_end',
  'stop',
  'calendar_id',
  'attendee_ids',
  'alarm_ids',
  'location',
  'privacy',
  'active',
  'show_as',
  'videocall_location',
]);

/** `_check_values_to_sync` (calendar_event.py:80-85): a synced field is written. */
export function checkValuesToSync(
  values: OdooValues,
  syncedFields: ReadonlySet<string> = GOOGLE_SYNCED_FIELDS,
): boolean {
  return Object.keys(values).some((key) => syncedFields.has(key));
}

/**
 * `google.event.sync.write` (google_event_sync.py:36-38): a synced-field write
 * without an explicit need_sync marks the record, unless sync is stopped.
 * Odoo mutates the values; the port returns them.
 */
export function computeNeedSyncWrite(
  values: OdooValues,
  syncedFields: ReadonlySet<string>,
  synchronizationStopped: boolean,
): OdooValues {
  if (
    !Object.hasOwn(values, 'need_sync') &&
    checkValuesToSync(values, syncedFields) &&
    !synchronizationStopped
  ) {
    return { ...values, need_sync: true };
  }
  return values;
}

/** `_get_update_future_events_values` (calendar_event.py:87-91). */
export function computeUpdateFutureEventsValues(base: OdooValues): OdooValues {
  return { ...base, need_sync: false };
}

/** `_get_remove_sync_id_values` (calendar_event.py:93-97). */
export function computeRemoveSyncIdValues(base: OdooValues): OdooValues {
  return { ...base, google_id: false };
}

/** `_get_archive_values` (calendar_event.py:99-102): archiving is not synchronized. */
export function computeArchiveValues(base: OdooValues): OdooValues {
  return { ...base, need_sync: false };
}

export interface EventUserInput {
  readonly userId: number | null;
  readonly userHasGoogleToken: boolean;
  readonly currentUserId: number;
}

/**
 * `_get_event_user` (calendar_event.py:452-456): the organizer when they have a
 * Google token, otherwise the current user.
 */
export function getEventUser(input: EventUserInput): number {
  return input.userId != null && input.userHasGoogleToken ? input.userId : input.currentUserId;
}

/**
 * `_get_event_owner` (calendar_event.py:461-463): the calendar owner when the
 * event has a calendar (possibly empty), else the event organizer. Odoo
 * returns an empty recordset, null here.
 */
export function getEventOwner(
  hasCalendar: boolean,
  calendarOwnerId: number | null,
  eventUserId: number | null,
): number | null {
  return hasCalendar ? calendarOwnerId : eventUserId;
}

export interface EventCalendarSyncState {
  readonly hasReadAccess: boolean;
  readonly calendarUserGoogleSyncEnabled: boolean;
  readonly hasOwnerWithGoogleSyncEnabled: boolean;
}

export interface ShouldBeSyncedInput {
  readonly needSync: boolean;
  readonly isDraft: boolean;
  readonly googleId: string | null;
  readonly calendar: EventCalendarSyncState | null;
}

/**
 * `_should_be_synced` (calendar_event.py:465-476): a draft without a Google id
 * waits for confirmation; in a calendar the user or an owner must have sync
 * enabled; otherwise the need_sync flag decides.
 */
export function shouldBeSynced(input: ShouldBeSyncedInput): boolean {
  if (input.isDraft && !input.googleId) {
    return false;
  }
  if (input.calendar) {
    const userEnabled =
      input.calendar.hasReadAccess && input.calendar.calendarUserGoogleSyncEnabled;
    if (!userEnabled && !input.calendar.hasOwnerWithGoogleSyncEnabled) {
      return false;
    }
  }
  return input.needSync;
}

/**
 * `_get_google_calendar_path` (google_event_sync.py:487-491): the calendar path
 * when the event has a calendar (possibly null when it is not synced), else
 * the primary calendar.
 */
export function getGoogleCalendarPath(
  hasCalendar: boolean,
  calendarPath: string | null,
): string | null {
  return hasCalendar ? calendarPath : 'primary';
}

/** `_get_post_sync_values` (google_event_sync.py:154-160). */
export function getPostSyncValues(requestId: string): {
  readonly googleId: string;
  readonly needSync: false;
} {
  return { googleId: requestId, needSync: false };
}

export interface SyncRecordState {
  readonly id: number;
  readonly active: boolean;
  readonly googleId: string | null;
  readonly needSync: boolean;
  readonly isDraft: boolean;
}

export interface Odoo2GooglePlan {
  /** Records to delete on Google: archived, still linked and pending. */
  readonly deleteIds: readonly number[];
  /** Records patched on Google: active and already linked. */
  readonly updatedIds: readonly number[];
  /** Records inserted on Google: active, unlinked and not draft. */
  readonly newIds: readonly number[];
}

/**
 * The record classification of `_sync_odoo2google` (google_event_sync.py:162-195):
 * active records are synced, the others are cancelled; linked ones are
 * updated, unlinked non-draft ones inserted. The owner/sync-status guard
 * around each API call stays in the caller.
 */
export function classifyOdoo2Google(records: readonly SyncRecordState[]): Odoo2GooglePlan {
  const toSync = records.filter((record) => record.active);
  const toSyncIds = new Set(toSync.map((record) => record.id));
  const cancelled = records.filter((record) => !toSyncIds.has(record.id));
  const updated = toSync.filter((record) => record.googleId);
  const created = toSync.filter((record) => !record.googleId && !record.isDraft);
  return {
    deleteIds: cancelled
      .filter((record) => record.googleId && record.needSync)
      .map((record) => record.id),
    updatedIds: updated.map((record) => record.id),
    newIds: created.map((record) => record.id),
  };
}

/**
 * `_sync_google2odoo` last-updated-wins (google_event_sync.py:201-257): a
 * Google update is applied when it is newer than or equal to the Odoo write
 * date. A version-13.4 migration leaves no write date, which forces the
 * update from Google.
 */
export function shouldApplyGoogleUpdate(
  googleUpdated: string,
  odooWriteDate: Date | null,
): boolean {
  if (!odooWriteDate) {
    return true;
  }
  return new Date(googleUpdated).getTime() >= odooWriteDate.getTime();
}

export interface AlldayRecurrenceRecord {
  readonly id: number;
  readonly needSync: boolean;
  readonly allday: boolean;
  readonly recurrency: boolean;
  readonly recurrenceId: number | null;
}

/**
 * `_handle_allday_recurrences_edge_case` (google_event_sync.py:142-152): when
 * every record is created without need_sync, an all-day recurring event that
 * is not yet attached to a recurrence must not be sent as a single event (its
 * recurrence would duplicate it). Returns the ids to set need_sync false.
 */
export function planAlldayRecurrencesEdgeCase(
  records: readonly AlldayRecurrenceRecord[],
  valsList: readonly OdooValues[],
): number[] {
  if (valsList.length === 0) {
    return [];
  }
  const forbidSync = valsList.every((vals) => !(vals.need_sync ?? true));
  if (!forbidSync) {
    return [];
  }
  return records
    .filter(
      (record) => record.needSync && record.allday && record.recurrency && !record.recurrenceId,
    )
    .map((record) => record.id);
}

export type SyncStatus = 'sync_active' | 'sync_paused' | 'sync_stopped';

export interface CalendarChangeInput {
  readonly hasCalendar: boolean;
  readonly googleId: string | null;
  readonly eventOwnerId: number | null;
  readonly newCalendarId: number | null;
  /** Google-synced calendar ids of the event owner. */
  readonly ownerSyncedCalendarIds: readonly number[];
  readonly lastGoogleCalendarSyncPath: string | null;
  readonly currentCalendarPath: string | null;
  readonly syncStatus: SyncStatus;
}

export type CalendarChangePlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'remember-source'; readonly lastGoogleCalendarSyncPath: string }
  | {
      readonly kind: 'delete';
      readonly calendarPath: string;
      readonly googleId: string;
      readonly clearGoogleId: true;
      readonly clearLastPath: true;
      readonly needSync: true;
    };

/**
 * `_handle_calendar_change` (google_event_sync.py:96-113): moving an event to
 * another synced calendar of the same owner only remembers the source path so
 * the move can happen in Google; moving it elsewhere deletes it from the
 * original owner's Google calendar and lets the new owner re-sync it, but only
 * while synchronization is active.
 */
export function planCalendarChange(input: CalendarChangeInput): CalendarChangePlan {
  if (!input.hasCalendar || !input.googleId || input.eventOwnerId == null) {
    return { kind: 'none' };
  }
  if (input.newCalendarId != null && input.ownerSyncedCalendarIds.includes(input.newCalendarId)) {
    if (!input.lastGoogleCalendarSyncPath && input.currentCalendarPath) {
      return { kind: 'remember-source', lastGoogleCalendarSyncPath: input.currentCalendarPath };
    }
    return { kind: 'none' };
  }
  if (input.syncStatus === 'sync_active' && input.currentCalendarPath) {
    return {
      kind: 'delete',
      calendarPath: input.currentCalendarPath,
      googleId: input.googleId,
      clearGoogleId: true,
      clearLastPath: true,
      needSync: true,
    };
  }
  return { kind: 'none' };
}
