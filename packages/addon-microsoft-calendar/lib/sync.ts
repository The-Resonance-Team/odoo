// Pure ports of the Microsoft Calendar synchronization decisions.
// Sources (pinned 67611077d3ee):
//   odoo-old/addons/microsoft_calendar/models/microsoft_sync.py
//   odoo-old/addons/microsoft_calendar/models/calendar_event.py
//   odoo-old/addons/microsoft_calendar/models/calendar_recurrence_rule.py
//   odoo-old/addons/microsoft_calendar/models/res_users.py
// Searches, writes, API calls, token refresh and post-commit hooks stay in
// the caller; docs/diff/microsoft-calendar.md maps every method.

export type Domain = readonly unknown[];

/** Odoo field values written by the caller, keyed by Odoo field name. */
export type OdooValues = Readonly<Record<string, unknown>>;

/**
 * calendar.event._get_microsoft_synced_fields (calendar_event.py:65-69).
 * The fields whose change marks an event to be re-synchronized.
 */
export const MICROSOFT_EVENT_SYNCED_FIELDS: ReadonlySet<string> = new Set([
  'name',
  'description',
  'allday',
  'start',
  'date_end',
  'stop',
  'user_id',
  'calendar_id',
  'privacy',
  'attendee_ids',
  'alarm_ids',
  'location',
  'show_as',
  'active',
  'videocall_location',
]);

/**
 * calendar.recurrence._get_microsoft_synced_fields (calendar_recurrence_rule.py:100-102):
 * the rrule plus the event synced fields.
 */
export const MICROSOFT_RECURRENCE_SYNCED_FIELDS: ReadonlySet<string> = new Set([
  'rrule',
  ...MICROSOFT_EVENT_SYNCED_FIELDS,
]);

/** True when any written key belongs to the synced field set. */
export function checkValuesToSync(
  values: OdooValues,
  syncedFields: ReadonlySet<string> = MICROSOFT_EVENT_SYNCED_FIELDS,
): boolean {
  return Object.keys(values).some((key) => syncedFields.has(key));
}

export type MicrosoftSyncStatus = 'sync_active' | 'sync_paused' | 'sync_stopped';

/**
 * res.users._get_microsoft_sync_status (res_users.py:87-96): paused parameter
 * wins, then a token with sync not stopped is active, then stopped; default active.
 */
export function computeMicrosoftSyncStatus(input: {
  readonly isPaused: boolean;
  readonly hasToken: boolean;
  readonly stopped: boolean;
}): MicrosoftSyncStatus {
  if (input.isPaused) {
    return 'sync_paused';
  }
  if (input.hasToken && !input.stopped) {
    return 'sync_active';
  }
  if (input.stopped) {
    return 'sync_stopped';
  }
  return 'sync_active';
}

/**
 * calendar.event._check_microsoft_sync_status (calendar_event.py:83-89): True
 * when the user has an Outlook token and synchronization is not stopped.
 */
export function isMicrosoftCalendarConnected(input: {
  readonly hasToken: boolean;
  readonly stopped: boolean;
}): boolean {
  return input.hasToken && !input.stopped;
}

/**
 * microsoft.calendar.sync.write (microsoft_sync.py:71-78): a synced-field
 * write without an explicit need_sync_m marks the record when sync is active.
 * Odoo mutates vals; the port returns the new values.
 */
export function computeNeedSyncMWrite(
  values: OdooValues,
  syncedFields: ReadonlySet<string>,
  syncStatus: MicrosoftSyncStatus,
): OdooValues {
  const hasSyncedField = checkValuesToSync(values, syncedFields);
  if (hasSyncedField && !Object.hasOwn(values, 'need_sync_m') && syncStatus === 'sync_active') {
    return { ...values, need_sync_m: true };
  }
  return values;
}

/**
 * microsoft.calendar.sync.create (microsoft_sync.py:119-122): when the user's
 * synchronization is stopped, force need_sync_m False on created records.
 */
export function computeCreateNeedSyncM(
  values: OdooValues,
  synchronizationStopped: boolean,
): OdooValues {
  if (synchronizationStopped) {
    return { ...values, need_sync_m: false };
  }
  return values;
}

/** _get_remove_sync_id_values (calendar_event.py:557-562). */
export function computeRemoveSyncIdValues(base: OdooValues = {}): OdooValues {
  return { ...base, microsoft_id: false, ms_universal_event_id: false, need_sync_m: false };
}

/** The archive write values used by _cancel_microsoft / archive flows. */
export function computeArchiveValues(base: OdooValues = {}): OdooValues {
  return { ...base, active: false, need_sync_m: true };
}

export interface SyncRecordState {
  readonly id: number;
  readonly active: boolean;
  readonly microsoftId: string | null;
  readonly msUniversalEventId: string | null;
  readonly needSyncM: boolean;
  readonly isDraft: boolean;
}

export interface Odoo2MicrosoftPlan {
  /** Cancelled (inactive) records that are synced and must be deleted in Outlook. */
  readonly deleteIds: readonly number[];
  /** Active synced records needing update. */
  readonly updatedIds: readonly number[];
  /** Active unsynced records to insert (draft/blocked filtered by caller). */
  readonly newIds: readonly number[];
}

/**
 * The record classification of _sync_odoo2microsoft (microsoft_sync.py:170-210):
 * active records are synced; inactive but synced records are deleted from
 * Outlook. New records are active, unsynced (no ms_universal_event_id).
 * Updated records are active, synced and need_sync_m.
 */
export function classifyOdoo2Microsoft(records: readonly SyncRecordState[]): Odoo2MicrosoftPlan {
  const toSync = records.filter((record) => record.active);
  const toSyncIds = new Set(toSync.map((record) => record.id));
  const cancelled = records.filter((record) => !toSyncIds.has(record.id));
  const updated = toSync.filter((record) => Boolean(record.msUniversalEventId));
  const created = toSync.filter((record) => !record.msUniversalEventId);
  return {
    deleteIds: cancelled
      .filter((record) => Boolean(record.msUniversalEventId))
      .map((record) => record.id),
    updatedIds: updated.filter((record) => record.needSyncM).map((record) => record.id),
    newIds: created
      .filter((record) => record.needSyncM && !record.isDraft)
      .map((record) => record.id),
  };
}

/** Values written after a successful Microsoft insert/patch sync. */
export function getPostSyncValues(input: {
  readonly microsoftId: string;
  readonly msUniversalEventId: string;
}): {
  readonly microsoft_id: string;
  readonly ms_universal_event_id: string;
  readonly need_sync_m: false;
} {
  return {
    microsoft_id: input.microsoftId,
    ms_universal_event_id: input.msUniversalEventId,
    need_sync_m: false,
  };
}

/** calendar.recurrence.range (calendar_recurrence_rule.py): count/forever/end_date. */
export function computeRecurrenceRange(input: {
  readonly endType: string | null | undefined;
  readonly count: number | null | undefined;
}): number {
  if (input.endType === 'count' && input.count && input.count > 0) {
    return input.count;
  }
  return 0;
}

/**
 * _get_microsoft_sync_domain lower-bound extension (microsoft_sync.py:430-440):
 * when a lower bound day range is configured, only events stopping after it are
 * synced. Otherwise the domain is unchanged.
 */
export function extendMicrosoftDomain(domain: Domain, lowerBoundIso: string | null): Domain {
  if (!lowerBoundIso) {
    return domain;
  }
  return [['stop', '>=', lowerBoundIso], ...domain];
}

/**
 * calendar.event._get_microsoft_sync_domain (calendar_event.py:539-555):
 * sync only events in a synced (primary) calendar. When a default calendar is
 * passed, include events with no calendar as a fallback.
 */
export function computeEventMicrosoftSyncDomain(input: {
  readonly calendarIds: readonly number[];
  readonly defaultCalendarId: number | null;
}): Domain {
  let domain: Domain = [['calendar_id', 'in', [...input.calendarIds]]];
  if (input.defaultCalendarId) {
    domain = [
      '|',
      ['calendar_id', '=', false],
      '&',
      ['calendar_id', 'in', [...input.calendarIds]],
      ['calendar_id', '=', input.defaultCalendarId],
    ];
  }
  return domain;
}

/**
 * _check_old_event_update_required (microsoft_sync.py:381-403): old-event
 * updates are applied when the event is still within lower bound, or when the
 * update time diff is at least 1 hour.
 */
export function checkOldEventUpdateRequired(input: {
  readonly lowerBound: Date;
  readonly stop: Date | null;
  readonly recurrenceStops: readonly Date[] | null;
  readonly updateTimeDiffMs: number;
}): boolean {
  let stopDateCondition = true;
  if (input.recurrenceStops) {
    stopDateCondition = input.recurrenceStops.some((stop) => stop >= input.lowerBound);
  } else if (input.stop) {
    stopDateCondition = input.stop >= input.lowerBound;
  }
  return stopDateCondition || input.updateTimeDiffMs >= 60 * 60 * 1000;
}

/** The settings fields hidden from session_info for Microsoft Calendar. */
export const MICROSOFT_SETTINGS_FIELDS_BLACKLIST: readonly string[] = [
  'microsoft_calendar_sync_token',
  'microsoft_synchronization_stopped',
  'microsoft_last_sync_date',
];

export function computeSettingsFieldsBlacklist(base: readonly string[]): readonly string[] {
  return [...base, ...MICROSOFT_SETTINGS_FIELDS_BLACKLIST];
}
