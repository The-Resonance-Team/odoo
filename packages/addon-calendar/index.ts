export { getWeekdayOccurrence } from './lib/weekday-occurrence';

export type {
  DateInversePlan,
  DateInverseValues,
  EventDateValues,
  EventDates,
  EventDurationValues,
  EventStopValues,
} from './lib/event-dates';

export {
  computeEventDates,
  computeEventDuration,
  computeEventStop,
  planDateInverse,
} from './lib/event-dates';

export type {
  CalendarAccessRole,
  DisplayNameValues,
  EffectivePrivacy,
  PrivateEventValues,
} from './lib/event-display';

export { checkPrivateEventConditions, computeEventDisplayName } from './lib/event-display';

export type { AlarmLinkValues } from './lib/event-alarm';

export { computeAlarmIds } from './lib/event-alarm';

export type {
  AttendeeCreateInput,
  AttendeeCreateValues,
  AttendeeInvitationMessage,
  AttendeeResponseKind,
  AttendeeResponsePlan,
  AttendeeState,
  AttendeeStateRow,
  AttendeeStateWrite,
} from './lib/attendee-state';

export {
  ATTENDEE_STATE_SELECTION,
  attendeeResponseKindForStatus,
  computeAttendeeCreateValues,
  computeCommonName,
  computeMailTz,
  computeUnsubscribePartnerIds,
  DEFAULT_ATTENDEE_STATE,
  planAttendeeResponse,
  planResetAttendeesStatus,
} from './lib/attendee-state';

export type {
  AttendeeDefaultRecipient,
  AttendeeMailTemplateDefaults,
  AttendeeNotificationMail,
  AttendeeNotificationPlan,
  AttendeeNotificationValues,
  AttendeeRecipientRow,
  InvitableAttendee,
  MailTemplateInput,
  NotificationAttendee,
} from './lib/attendee-notification';

export {
  computeAttendeeDefaultRecipients,
  computeAttendeeMailTemplateDefaults,
  planAttendeeNotification,
  selectAttendeesToInvite,
} from './lib/attendee-notification';

export type {
  AttendeeDetail,
  AttendeeDetailPartner,
  AttendeeDetailRow,
  AttendeeDetailValues,
} from './lib/attendee-details';

export { computeAttendeeDetails } from './lib/attendee-details';

export type {
  AttendeeCommandsPlan,
  CalendarTrackingSubtype,
  ExistingAttendee,
} from './lib/event-attendee';

export {
  computeActivityDeadlineFromStart,
  computeNewInvitedAttendees,
  computeSkipSendMailStatusUpdate,
  computeTrackLogDefaultSubtype,
  planAttendeeCommands,
} from './lib/event-attendee';

export type {
  AttendeeOrganizerRow,
  AttendeesCount,
  PartnerEmail,
} from './lib/event-attendee-computes';

export {
  computeAttendeesCount,
  computeInvalidEmailPartnerIds,
  computeIsOrganizerAlone,
  findPartnerCustomer,
} from './lib/event-attendee-computes';

export type {
  ActivityCreateContext,
  ActivityCreateContextValues,
  ActivityDeadlineSyncBase,
  ActivityDeadlineSyncValues,
  ActivityDoneMessageExtraValues,
  ActivitySyncEvent,
  ActivitySyncValues,
} from './lib/activity-meeting';

export {
  computeActivityCalendarEventId,
  computeActivityCreateContext,
  computeActivityDoneMessageExtraValues,
  computeActivitySyncValues,
  planActivityDeadlineSync,
} from './lib/activity-meeting';

export type {
  EndType,
  MonthBy,
  RecurrenceNameInput,
  RruleFreq,
  RruleType,
  RruleWeekday,
  WeekdayKey,
  WeekdaySelection,
} from './lib/calendar-recurrence';

export {
  computeIsAllDay,
  computeRecurrenceName,
  computeWeekDays,
  freqToRrule,
  freqToSelect,
  MAX_RECURRENT_EVENT,
  RRULE_WEEKDAYS,
  weekdayToField,
} from './lib/calendar-recurrence';

export type {
  RruleParams,
  RruleParamsInput,
  RruleSerializeInput,
  RruleWeekdaySpec,
  StartOfPeriodInput,
} from './lib/calendar-rrule';

export {
  checkRruleSerialize,
  computeRruleParams,
  computeStartOfPeriod,
} from './lib/calendar-rrule';

export type { ParsedRrule } from './lib/calendar-rrule-parse';

export { computeUntilDate, parseRrule } from './lib/calendar-rrule-parse';

export type {
  AlarmInterval,
  AlarmType,
  DurationMinutesInput,
  MailTemplateIdInput,
  OnchangeDurationIntervalInput,
  OnchangeDurationIntervalValues,
} from './lib/calendar-alarm';

export {
  ALARM_INTERVAL_LABELS,
  ALARM_TYPE_LABELS,
  computeDurationMinutes,
  computeMailTemplateId,
  computeOnchangeDurationInterval,
  searchDurationMinutes,
} from './lib/calendar-alarm';

export type {
  AlarmCheck,
  AlarmCheckEvent,
  AlarmCheckInput,
  AlarmForCheck,
  NotificationMessageInput,
  NotificationReminder,
  NotificationReminderInput,
} from './lib/calendar-alarm-manager';

export {
  checkAlarmsForOneDate,
  computeNotificationReminder,
  formatNotificationMessage,
} from './lib/calendar-alarm-manager';

export type {
  AccessRole,
  CalendarIdSets,
  CalendarMembership,
  PrimaryCalendarCreateValues,
  PrimaryCalendarMembershipValues,
  PrimaryCalendarUser,
  SelectedCalendarsPartnerIdsInput,
  SystrayCalendarEventDomainInput,
  SystrayDateBounds,
} from './lib/res-users';

export {
  computeCalendarIds,
  computePrimaryCalendar,
  computePrimaryCalendarCreateValues,
  computeSelectedCalendarPartnerIds,
  computeSystrayCalendarEventDomain,
  computeSystrayDateBounds,
} from './lib/res-users';

export type {
  AttendeeDetailInput,
  AttendeeRecord,
  BusyCalendarEventsInput,
  BusyEvent,
  MeetingDisplay,
  MeetingDisplayInput,
  MeetingInput,
  MeetingRow,
  PartnerNode,
} from './lib/res-partner';

export {
  computeCreationMessage,
  computeMeeting,
  computeMeetingCount,
  computeMeetingDisplay,
  getAttendeeDetail,
  getBusyCalendarEvents,
} from './lib/res-partner';
