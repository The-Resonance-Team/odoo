// Public entry point: pure ports of the pos_event registration popup,
// order answer editing, order line rules, data service options and print
// decisions. Implementation lives in lib/ and is private.
// docs/diff/pos_event.md maps every method.

export type {
  CustomerAutofill,
  RegistrationConfirmPlan,
  RegistrationPopupDataItem,
  RegistrationPopupPayload,
  RegistrationPopupState,
  RegistrationQuestion,
  RegistrationStateEntry,
} from './lib/event-registration-popup';

export {
  applyCustomerAutofill,
  expandRegistrationData,
  getRegistrationFieldKey,
  getRegistrationValidationClass,
  initializeRegistrationState,
  isQuestionMissingMandatoryAnswer,
  isRegistrationConfirmEnabled,
  isValidRegistrationEmail,
  isValidRegistrationPhone,
  partitionRegistrationQuestions,
  planRegistrationConfirm,
  validateRegistrationQuestion,
} from './lib/event-registration-popup';

export type {
  AnswerOperation,
  AnswerValueFields,
  ExistingRegistrationAnswer,
  OrderlineRegistrationJsonSource,
  QuestionForAnswerEdit,
  RegistrationAnswerEditInput,
  RegistrationAnswerEditPlan,
  RegistrationAnswerValue,
  RegistrationFieldUpdate,
  RegistrationForAnswerEdit,
} from './lib/order-summary';

export {
  classifyAnswerWrite,
  planRegistrationAnswerEdits,
  serializeOrderlineRegistrationAnswers,
} from './lib/order-summary';

export type {
  EventTicketRef,
  OrderForRegistrations,
  OrderLineQuantityPlan,
} from './lib/pos-order-line';

export {
  canMergeEventOrderLines,
  collectOrderEventRegistrations,
  planOrderLineQuantityChange,
} from './lib/pos-order-line';

export type {
  DataServiceOptionsParts,
  DataServiceTableEntry,
  RegistrationAnswerRemovalRecord,
  RegistrationRemovalRecord,
  RemovableOrderRef,
} from './lib/data-service-options';

export {
  canRemoveEventRegistration,
  canRemoveEventRegistrationAnswer,
  extendPosEventDataServiceOptions,
  POS_EVENT_DYNAMIC_MODELS,
  POS_EVENT_PROHIBITED_AUTO_LOADED_MODELS,
} from './lib/data-service-options';

export type {
  ExtractRegistrationDataResult,
  IdentificationQuestion,
  RegistrationAnswerCreateCommand,
  RegistrationAnswerCreateFields,
} from './lib/registration-answers';

export {
  buildRegistrationAnswerCommands,
  extractRegistrationData,
} from './lib/registration-answers';

export type { BadgeDoneWrite } from './lib/print';

export {
  EVENT_BADGE_REPORT_XMLID,
  EVENT_PRINT_OPTION_LABELS,
  planBadgeDoneWrite,
  shouldAddEventPrintOptions,
} from './lib/print';
