export type {
  DateRangeValues,
  DateTzValues,
  EventDefaultDates,
  EventDomain,
  FinishedValues,
  OngoingValues,
  OneDayValues,
} from './lib/event-event-dates';

export {
  computeDateTz,
  computeIsFinished,
  computeIsOngoing,
  computeIsOneDay,
  defaultEventDates,
  getDateRangeStr,
  searchIsFinished,
  searchIsOngoing,
} from './lib/event-event-dates';

export type {
  OnchangeSeatsMaxInput,
  SeatsInput,
  SeatsLimitedInput,
  SeatsMaxInput,
  SeatsMaxWarning,
  SeatsValues,
  TicketSaleDates,
} from './lib/event-event-seats';

export {
  computeRegistrationsStarted,
  computeSeats,
  computeSeatsLimited,
  computeSeatsMax,
  computeStartSaleDate,
  onchangeSeatsMax,
} from './lib/event-event-seats';

export type {
  SeatAvailabilityCombination,
  SeatAvailabilityInput,
  SeatVerificationCombination,
  SlotSeats,
  SlotVerification,
  TicketSeats,
  TicketVerification,
  VerifySeatsInput,
} from './lib/event-seats-availability';

export {
  getSeatsAvailability,
  SeatsAvailabilityError,
  verifySeatsAvailability,
} from './lib/event-seats-availability';

export type {
  RegistrationsOpenInput,
  RegistrationsSoldOutInput,
  SlotTicketRegistration,
  TicketOpenValues,
  TicketSoldOutValues,
} from './lib/event-registrations';

export { computeRegistrationsOpen, computeRegistrationsSoldOut } from './lib/event-registrations';

export type {
  DisplayNameValues,
  EventUrlValues,
  KanbanStateValues,
  NoteValues,
  TagIdsValues,
  TicketInstructionsValues,
} from './lib/event-event-config';

export {
  computeDisplayName,
  computeEventShareUrl,
  computeEventUrl,
  computeKanbanState,
  computeNote,
  computeTagIds,
  computeTicketInstructions,
} from './lib/event-event-config';

export type {
  ClosingDateInput,
  EventUrlInput,
  SlotDates,
  SlotsDatesInput,
} from './lib/event-event-checks';

export {
  checkClosingDate,
  checkEventUrl,
  checkSlotsDates,
  onchangeEventUrl,
} from './lib/event-event-checks';

export type {
  EventMailTypeDefaultsInput,
  EventMailTypeValues,
  EventTypeSeatsMaxInput,
} from './lib/event-type';

export { computeEventTypeSeatsMax, defaultEventMailTypeIds } from './lib/event-type';

export type { EventStageDefaults } from './lib/event-stage';

export { EVENT_STAGE_DEFAULTS } from './lib/event-stage';

export { defaultTagCategorySequence, defaultTagColor } from './lib/event-tag';

export type { DigestKpiSettings } from './lib/digest';

export { getKpiCustomSettings } from './lib/digest';

export type { GoogleMapSignedImgInput, MapLocation, StaticMapUrlInput } from './lib/res-partner';

export { computeStaticMapUrl, googleMapSignedImg } from './lib/res-partner';

export type {
  GoogleMapsCredentials,
  MapsStaticApiKeyInput,
  MapsStaticApiSecretInput,
  WebsiteEventTrackInput,
  WebsiteEventTrackValues,
} from './lib/res-config-settings';

export {
  checkGoogleMapsStaticApiSecret,
  computeMapsStaticApiKey,
  computeMapsStaticApiSecret,
  defaultUseGoogleMapsStaticApi,
  onchangeModuleWebsiteEventTrack,
} from './lib/res-config-settings';

export type { QuestionType, RegistrationState } from './lib/types';

export type {
  PartnerContactValues,
  PartnerSyncField,
  PartnerSyncValues,
  RegistrationPartnerSyncValues,
  RegistrationPartnerValues,
} from './lib/registration-partner';

export {
  computeRegistrationPartnerValues,
  synchronizePartnerValues,
} from './lib/registration-partner';

export type { DateClosedValues } from './lib/registration-dates';

export {
  buildEventEndDateDomain,
  computeDateClosed,
  computeEventBeginDate,
  computeEventEndDate,
} from './lib/registration-dates';

export type {
  RemainingEntriesValues,
  SeatCheckRegistration,
  SeatCheckRow,
} from './lib/registration-seats';

export { computeRemainingEntries, planSeatAvailabilityChecks } from './lib/registration-seats';

export type {
  EventOnchangeResult,
  EventOnchangeValues,
  EventSlotCheckRegistration,
  EventTicketCheckRegistration,
} from './lib/registration-validation';

export { checkEventSlot, checkEventTicket, planEventOnchange } from './lib/registration-validation';

export type {
  AttendeeScanResult,
  AttendeeScanStatus,
  AttendeeScanValues,
  AttendEventAction,
  AttendEventPlan,
  CancelLastSubRegistrationPlan,
  MainRegistrationRow,
  SubRegistrationRow,
} from './lib/registration-actions';

export {
  computeAttendeeScan,
  computeRegistrationDisplayName,
  planAttendEvent,
  planCancelLastSubRegistration,
} from './lib/registration-actions';

export type {
  RegistrationMailTemplateDefaults,
  RegistrationMessageSubjectValues,
} from './lib/registration-mail';

export {
  computeRegistrationMailTemplateDefaults,
  computeRegistrationMessageSubject,
} from './lib/registration-mail';

export type { DateClosedTodayValues } from './lib/registration-summary';

export { computeIsDateClosedToday } from './lib/registration-summary';

export type {
  DefaultQuestionReusableValues,
  QuestionActionContext,
  QuestionReusableValues,
} from './lib/question';

export {
  checkAnsweredQuestionUnlink,
  checkDefaultQuestionReusable,
  checkDefaultQuestionUnlink,
  checkQuestionTypeChange,
  computeQuestionAnswersAction,
  computeQuestionEventAction,
  computeQuestionEventCounts,
  computeQuestionIsReusable,
} from './lib/question';

export type { RegistrationAnswerDisplayValues, RegistrationAnswerValues } from './lib/answer';

export {
  checkRegistrationAnswerValue,
  checkSelectedQuestionAnswerUnlink,
  computeRegistrationAnswerDisplayName,
} from './lib/answer';

export type { Domain, DomainLeaf } from './lib/domain';

export type { IntervalUnit } from './lib/dates';

export type {
  IntervalType,
  MailState,
  EventBasedDomainInput,
  EventBasedExecutionInput,
  EventBasedExecutionPlan,
  ExecuteAction,
  ExecutePlan,
  ExecuteScheduler,
  MailSlotRow,
  MailStateInput,
  ScheduledDateInput,
  SlotBasedExecutionInput,
  SlotBasedExecutionPlan,
} from './lib/event-mail-schedule';

export {
  buildEventBasedRegistrationDomain,
  computeMailState,
  computeScheduledDate,
  planEventBasedExecution,
  planExecute,
  planSlotBasedExecution,
} from './lib/event-mail-schedule';

export type { EventMailValues, EventMailValuesInput, NotificationType } from './lib/mail-scheduler';

export {
  computeNotificationType,
  prepareEventMailValues,
  templateModelByNotificationType,
} from './lib/mail-scheduler';

export type {
  AttendeeMailChunk,
  AttendeeMailPlan,
  AttendeeMailRow,
  MailCountDoneInput,
  MailCountDoneValues,
  MailRegistrationCreateInput,
  MailRegistrationCreateValues,
  MailSlotCount,
  NewAttendeeDomainInput,
  SchedulerCount,
} from './lib/event-mail-attendee';

export {
  buildNewAttendeeDomain,
  computeMailCountDone,
  computeMailRegistrationCreateChunks,
  planAttendeeMailChunks,
} from './lib/event-mail-attendee';

export type {
  ComposerValues,
  ComposerValuesInput,
  MailAuthor,
  MailAuthorCandidate,
  MailAuthorInput,
  MailAuthorSource,
  TemplateRef,
  TemplateRefFilterResult,
  TemplateRefScheduler,
} from './lib/event-mail-send';

export {
  computeComposerValues,
  computeScheduleCommunicationsDomain,
  filterTemplateRef,
  selectMailAuthor,
} from './lib/event-mail-send';

export type { PartnerRef, WarnErrorCause, WarnErrorInput, WarnErrorPlan } from './lib/warn-error';

export { planWarnError } from './lib/warn-error';

export type {
  ExecuteOnRegistrationsPlan,
  MailRegistrationRow,
  MailRegistrationScheduledDateInput,
} from './lib/event-mail-registration';

export {
  buildExecuteDomain,
  computeMailRegistrationScheduledDate,
  getSkipDomain,
  planExecuteOnRegistrations,
} from './lib/event-mail-registration';

export type { MailSlotScheduledDateInput } from './lib/event-mail-slot';

export { computeMailSlotScheduledDate } from './lib/event-mail-slot';

export type {
  CurrentLimitPerOrderInput,
  DefaultTicketNameInput,
  IsSoldOutInput,
  SaleAvailableInput,
  TicketDisplayNameInput,
  TicketLimitRow,
  TicketSaleWindowInput,
  TicketSeatsInput,
} from './lib/event-ticket';

export {
  computeCurrentLimitPerOrder,
  computeDefaultTicketName,
  computeIsExpired,
  computeIsLaunched,
  computeIsSoldOut,
  computeSaleAvailable,
  computeTicketDisplayName,
  computeTicketMultilineDescription,
  computeTicketSeats,
  ticketTimeZone,
} from './lib/event-ticket';

export { computeSeatsFromCounts } from './lib/seats';

export type {
  TicketDatesCheckInput,
  TicketEntryRow,
  TicketLimitCheckInput,
  TicketUnlinkCheckInput,
} from './lib/event-ticket-checks';

export {
  checkTicketDatesCoherency,
  checkTicketEntryLimit,
  checkTicketLimitMaxPerOrder,
  checkTicketUnlink,
} from './lib/event-ticket-checks';

export type { SlotDatetimes, SlotDatetimesInput, SlotDisplayNameInput } from './lib/event-slot';

export { computeSlotDatetimes, computeSlotDisplayName } from './lib/event-slot';

export type { SlotHoursInput, SlotTimeRangeInput } from './lib/event-slot-checks';

export { checkSlotHours, checkSlotTimeRange } from './lib/event-slot-checks';

export type {
  SlotSeatsInput,
  SlotSoldOutInput,
  SlotUnlinkCheckInput,
} from './lib/event-slot-seats';

export { checkSlotUnlink, computeSlotIsSoldOut, computeSlotSeats } from './lib/event-slot-seats';

export {
  computeSeatsLimited as computeTicketSeatsLimited,
  getEventTicketFieldsWhitelist,
} from './lib/event-type-ticket';

export type { TemplateRefRecord, TemplateUnlinkCleanup } from './lib/mail-template';

export { filterTemplateOnEventDomain, planTemplateUnlinkCleanup } from './lib/mail-template';
