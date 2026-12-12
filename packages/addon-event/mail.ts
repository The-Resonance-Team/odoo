// Public entry point: pure ports of Odoo 20 event mail, tickets and slots.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/event.md maps every method.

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

export { computeTicketSeatsLimited, getEventTicketFieldsWhitelist } from './lib/event-type-ticket';

export type { TemplateRefRecord, TemplateUnlinkCleanup } from './lib/mail-template';

export { filterTemplateOnEventDomain, planTemplateUnlinkCleanup } from './lib/mail-template';
