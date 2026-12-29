// Public entry point: the pure pos.order line and registration checks.
// Implementation lives in lib/ and is private (packages/README.md).

export type {
  CheckPosOrderLineInput,
  EventQuestionAnswerRecord,
  EventQuestionRecord,
  EventSlotRecord,
  EventTicketRecord,
  LinePriceInput,
  PosCommand,
  PosOrderErrorCode,
  RegistrationLookups,
} from './lib/pos-order';
export {
  checkEventRegistrationVals,
  checkPosOrderLine,
  Command,
  computeLinePrice,
  createCommand,
  PosOrderValidationError,
} from './lib/pos-order';
