// Public entry point: the pure event page decisions of pos_self_order_event.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/pos_self_order_event.md maps every method.

export type {
  EventQuestions,
  FieldErrorInput,
  FormRef,
  InputProps,
  QuestionToValidate,
  QuestionValidators,
  ValidateAnswersInput,
} from './lib/event-page-questions';
export {
  defaultQuestionValidators,
  getFieldErrorClass,
  getFieldKey,
  getInputProps,
  groupEventQuestions,
  isTextInput,
  isUserDataField,
  markTouched,
  ticketForms,
  validateAnswers,
  validateQuestion,
} from './lib/event-page-questions';

export type {
  BackStepPlan,
  EventStep,
  EventStepId,
  NextEnabledInput,
  StepClickInput,
  StepNavigationInput,
} from './lib/event-page-steps';
export {
  backStep,
  eventSteps,
  isBackVisible,
  isNextEnabled,
  nextStep,
  onStepClicked,
} from './lib/event-page-steps';

export type {
  CanIncreaseTicketInput,
  IncreaseDecision,
  LimitType,
  SeatAvailabilityInput,
  SlotInfo,
} from './lib/event-page-seats';
export {
  canIncreaseTicket,
  eventTotalSeats,
  limitMessage,
  seatAvailability,
  slotAvailabilityText,
} from './lib/event-page-seats';

export type {
  ChangeTicketQuantityInput,
  SelectSlotInput,
  SelectSlotPlan,
  TicketQuantityChange,
} from './lib/event-page-quantities';
export {
  buildSlotTicketPairs,
  changeTicketQuantity,
  reduceSlotTicketAvailabilities,
  selectSlot,
  updateGlobalAnswer,
  updateTicketDetail,
} from './lib/event-page-quantities';

export type {
  AnswerCommand,
  AnswerLookup,
  ExtractedAnswers,
  QuestionLookup,
  RegistrationValuesInput,
  TicketCartLine,
} from './lib/event-page-registrations';
export {
  buildRegistrationValues,
  extractAnswers,
  formatChoiceAnswers,
  formatTextAnswers,
  planTicketCartLines,
} from './lib/event-page-registrations';
