// Public entry point of @odoo/addon-microsoft-calendar.
// Pure ports of the Odoo 20 microsoft_calendar addon. Source: odoo-old/addons/microsoft_calendar
// (pinned 67611077d3ee); docs/diff/microsoft-calendar.md maps every method.

export type {
  MicrosoftEventData,
  MicrosoftRecurrenceValues,
  MicrosoftEventOwnerInput,
} from './lib/microsoft-event';
export {
  filterCancelledEvents,
  getMicrosoftEventIcalUid,
  getMicrosoftEventId,
  getMicrosoftIds,
  getMicrosoftUids,
  getOrganizerEmailNormalized,
  getRecurrence,
  isCancelled,
  isRecurrence,
  isRecurrenceOutlier,
  isRecurrent,
  isRecurrentNotMaster,
  isRemoved,
  resolveOwnerId,
} from './lib/microsoft-event';

export type {
  OdooValues,
  SyncRecordState,
  Odoo2MicrosoftPlan,
  MicrosoftSyncStatus,
} from './lib/sync';
export {
  MICROSOFT_EVENT_SYNCED_FIELDS,
  MICROSOFT_RECURRENCE_SYNCED_FIELDS,
  MICROSOFT_SETTINGS_FIELDS_BLACKLIST,
  checkOldEventUpdateRequired,
  checkValuesToSync,
  classifyOdoo2Microsoft,
  computeArchiveValues,
  computeCreateNeedSyncM,
  computeEventMicrosoftSyncDomain,
  computeMicrosoftSyncStatus,
  computeNeedSyncMWrite,
  computeRecurrenceRange,
  computeRemoveSyncIdValues,
  computeSettingsFieldsBlacklist,
  extendMicrosoftDomain,
  getPostSyncValues,
  isMicrosoftCalendarConnected,
} from './lib/sync';

export type {
  OrganizerValidationInput,
  OrganizerUpdateRuleInput,
  OrganizerSyncStoppedInput,
  EventUpdateOrderInput,
  MicrosoftUpdateOrder,
} from './lib/permissions';
export {
  ORGANIZER_SYNC_STOPPED_ERROR,
  ORGANIZER_UPDATE_ERROR,
  ORGANIZER_UPDATE_RULE_ERROR,
  RECURRENCE_CREATION_FORBIDDEN_ERROR,
  RECURRENCE_OVERLAP_ERROR,
  RECURRENCE_UPDATE_FORBIDDEN_ERROR,
  getMicrosoftUpdateItemOrder,
  hasRecurrenceOverlapping,
  isMatchTimeslot,
  isMicrosoftInsertionBlocked,
  shouldBlockOrganizerSyncStoppedUpdate,
  shouldBlockOrganizerUpdate,
  shouldBlockOrganizerValidation,
} from './lib/permissions';

export type {
  MicrosoftEventPayload,
  MicrosoftRecurrencePayload,
  MicrosoftValuesInput,
} from './lib/values';
export {
  ATTENDEE_CONVERTER_M2O,
  ATTENDEE_CONVERTER_O2M,
  VIDEOCALL_URL_PATTERNS,
  computeMicrosoftEventValues,
  isTeamsVideocallLocation,
} from './lib/values';

export {
  DEFAULT_MICROSOFT_SYNC_RANGE_DAYS,
  FULL_SYNC_REQUIRED_CODES,
  MICROSOFT_ANSWER_ACTIONS,
  MICROSOFT_CALENDAR_SCOPE,
  computeSyncRangeWindow,
  isFullSyncRequired,
  isMicrosoftServiceAuthorized,
} from './lib/service';
export type { MicrosoftAnswerAction } from './lib/service';

export {
  MAX_RECURRENT_EVENT,
  RECURRENCE_DEFAULT_NEED_SYNC_M,
  computeOdooRecurrenceValuesFromMicrosoft,
} from './lib/recurrence';

export {
  computeAttendeeCommandsFromMicrosoft,
  computeOdooEventValuesFromMicrosoft,
  computeReminderCommandsFromMicrosoft,
  reminderSpec,
} from './lib/values.convert';

export type {
  AttendeeCommand,
  MicrosoftToOdooValuesInput,
  OdooAttendeeCommandResult,
  OdooEventValues,
  ReminderCommandInput,
} from './lib/values.convert';
