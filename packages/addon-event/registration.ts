// Public entry point: pure ports of Odoo 20 event registration and
// questions. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/event-registration.md maps every method.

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
