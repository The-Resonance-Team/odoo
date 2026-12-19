// Public entry point of @odoo/addon-google-calendar.
// Pure ports of the Odoo 20 google_calendar addon. Source: odoo-old/addons/google_calendar
// (pinned 67611077d3ee); docs/diff/google-calendar.md maps every method.

export type {
  AmbiguousEventLink,
  GoogleEventData,
  GoogleEventOwnerInput,
} from './lib/google-event';

export {
  filterCancelledEvents,
  fullRecurringEventId,
  getEventRrule,
  getGoogleEventId,
  getMeetingUrl,
  getMetaOdooId,
  isAvailable,
  isCancelled,
  isRecurrence,
  isRecurrenceFollower,
  isRecurrent,
  isTypeAmbiguous,
  resolveOwnerId,
  resolveTypeAmbiguity,
} from './lib/google-event';

export type { EventGoogleIdInput } from './lib/event-google-id';

export { computeEventGoogleId, getEventGoogleId } from './lib/event-google-id';

export type {
  AlldayRecurrenceRecord,
  CalendarChangeInput,
  CalendarChangePlan,
  EventCalendarSyncState,
  EventUserInput,
  Odoo2GooglePlan,
  OdooValues,
  ShouldBeSyncedInput,
  SyncRecordState,
  SyncStatus,
} from './lib/event-sync';

export {
  checkValuesToSync,
  classifyOdoo2Google,
  computeArchiveValues,
  computeNeedSyncWrite,
  computeRemoveSyncIdValues,
  computeUpdateFutureEventsValues,
  getEventOwner,
  getEventUser,
  getGoogleCalendarPath,
  getPostSyncValues,
  GOOGLE_SYNCED_FIELDS,
  planAlldayRecurrencesEdgeCase,
  planCalendarChange,
  shouldApplyGoogleUpdate,
  shouldBeSynced,
} from './lib/event-sync';

export type {
  EventCancelInput,
  EventCancelPlan,
  ModifyEventPermissionInput,
  ModifyEventPermissionPlan,
  SkipSendMailStatusUpdateInput,
  VideocallSource,
} from './lib/event-permissions';

export {
  ALARM_IDS_SYNC_LIMIT_MESSAGE,
  computeUserCanEdit,
  computeVideocallSource,
  isPrivateEventBlockedForReader,
  MEET_ROUTE,
  MODIFY_EVENT_PERMISSION_ERROR,
  planEventCancel,
  planModifyEventPermission,
  shouldWarnAlarmIdsSyncLimit,
  skipSendMailStatusUpdate,
} from './lib/event-permissions';

export type {
  GoogleEventTimes,
  OdooEventCalendarInput,
  OdooEventValues,
  OdooEventValuesInput,
  RelatedEventTimes,
} from './lib/event-odoo-values';

export { computeGoogleEventTimes, computeOdooEventValues } from './lib/event-odoo-values';

export type {
  AlarmCreateValues,
  AlarmInterval,
  AttendeeCommand,
  AttendeeCommandsInput,
  AttendeeCommandsPlan,
  ExistingAlarmInput,
  ExistingAttendeeInput,
  GoogleAttendeeInput,
  GoogleReminderInput,
  PartnerCommand,
  PartnerNameUpdate,
  ReminderLabels,
  ReminderPlan,
  SyncPartnerInput,
} from './lib/event-attendee-commands';

export {
  planAttendeeCommands,
  planReminderCommands,
  selectReminderOverrides,
} from './lib/event-attendee-commands';

export type {
  GoogleEventAlarmInput,
  GoogleEventAttendeeInput,
  GoogleEventPayload,
  GoogleEventSourceInput,
  GoogleEventTimePayload,
  GoogleEventValuesInput,
} from './lib/event-google-values';

export { computeGoogleEventValues } from './lib/event-google-values';

export type {
  BaseEventTimeValues,
  RecurrenceAttendeeUpdateInput,
  RecurrenceAttendeeUpdatePlan,
  RecurrenceGooglePayload,
  RecurrenceGoogleValuesInput,
  RecurrenceOdooValues,
  RecurrenceWritePlan,
  RecurrenceWritePlanInput,
  ShouldSyncRecurrenceInput,
} from './lib/recurrence';

export {
  computeRecurrenceGoogleValues,
  computeRecurrenceOdooValues,
  computeRecurrenceWriteValues,
  planRecurrenceAttendeeUpdates,
  planRecurrenceWrite,
  RECURRENCE_GOOGLE_SYNCED_FIELDS,
  shouldRecreateRecurrence,
  shouldSyncRecurrence,
  transformRruleForGoogle,
} from './lib/recurrence';

export type {
  EventSyncDomainInput,
  FullSyncTimeRange,
  RecordsToSyncCalendar,
  RecordsToSyncInput,
  ResetAccountEventDomainInput,
} from './lib/sync-domain';

export {
  computeAnyRecordsToSyncDomain,
  computeCalendarSyncDomain,
  computeEventSyncDomain,
  computeFromGoogleIdsDomain,
  computeFullSyncTimeRange,
  computeRecurrenceSyncDomain,
  computeRecordsToSyncDomain,
  computeResetAccountEventDomain,
  computeResetAccountRecurrenceDomain,
} from './lib/sync-domain';

export type {
  AccessRoleInput,
  CalendarClassification,
  CalendarOdooValues,
  CalendarOdooValuesInput,
  CalendarSyncAction,
  CalendarUserCommand,
  GoogleCalendarInput,
  OdooCalendarInput,
  OdooCalendarUserInput,
} from './lib/calendar-sync';

export {
  classifyCalendarsGoogle2Odoo,
  computeCalendarOdooValues,
  computeCalendarSyncAction,
  getDeletedCalendars,
  getGooglePath,
  getOdooAccessRole,
  getPrimaryCalendars,
  GOOGLE_TO_ODOO_ACCESS_ROLE,
  quoteGoogleCalendarId,
} from './lib/calendar-sync';

export {
  CALENDAR_GOOGLE_SYNCED_FIELDS,
  computeCalendarGooglePatchValues,
  computeCalendarGoogleValues,
  computeCalendarUserCreateValues,
  computeCalendarUserFilters,
  computeDefaultCalendarUserValues,
  getCalendarUserWritableFields,
  getPublicWritableFields,
  planCalendarUserWrite,
} from './lib/calendar-user';

export type {
  GoogleAuthTokenValues,
  GoogleAuthTokenValuesInput,
  GoogleCalendarSyncStatus,
  GoogleSyncStatus,
  GoogleSyncStatusInput,
  StopSyncCalendar,
} from './lib/user-sync';

export {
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
} from './lib/user-sync';

export type {
  GoogleAuthStateInput,
  SyncDataStatus,
  SyncDataStatusInput,
  SyncDataStatusResult,
} from './lib/sync-status';

export { computeGoogleAuthState, computeSyncDataStatus, getCalendarScope } from './lib/sync-status';

export type { AttendeeSyncEvent, AttendeeSyncPlan } from './lib/attendee-sync';

export { planAttendeeEventSync } from './lib/attendee-sync';

export type { GoogleSyncErrorReasonInput } from './lib/sync-error';

export {
  computeGoogleSyncErrorReason,
  isHandledGoogleError,
  NON_ORGANIZER_REASON,
} from './lib/sync-error';
