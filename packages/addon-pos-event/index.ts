// Public entry point: pure ports of Odoo 20 pos_event models and data sync.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/pos_event.md maps every method. The sale flow is ./sale and the
// registration flow is ./registration.

export type {
  ComputePosPriceTotalInput,
  PosPriceEvent,
  PosPriceLine,
  SlotTicketSeatsInput,
} from './lib/event-event';

export {
  buildLinkedPosOrdersDomain,
  computePosPriceTotals,
  getSlotTicketsAvailabilityPos,
  POS_ORDER_FORM_ACTION_XMLID,
} from './lib/event-event';

export {
  appendPosOrderLineEventFields,
  appendPosSessionEventModels,
  buildAttendeeListDomain,
  EVENT_BADGE_REPORT_XMLID,
  EVENT_EVENT_DEPENDENCIES,
  EVENT_EVENT_POS_FIELDS,
  EVENT_QUESTION_ANSWER_DEPENDENCIES,
  EVENT_QUESTION_ANSWER_POS_FIELDS,
  EVENT_QUESTION_DEPENDENCIES,
  EVENT_QUESTION_POS_FIELDS,
  EVENT_REGISTRATION_ACTION_XMLID,
  EVENT_REGISTRATION_ANSWER_POS_FIELDS,
  EVENT_REGISTRATION_POS_FIELDS,
  EVENT_SLOT_POS_FIELDS,
  EVENT_TICKET_DEPENDENCIES,
  EVENT_TICKET_POS_FIELDS,
  EVENT_TICKET_REPORT_XMLID,
  eventEventLoadDomain,
  eventQuestionAnswerLoadDomain,
  eventQuestionLoadDomain,
  eventRegistrationAnswerLoadDomain,
  eventRegistrationLoadDomain,
  eventSlotLoadDomain,
  eventTicketLoadDomain,
  POS_ORDER_LINE_EVENT_POS_FIELDS,
  POS_SESSION_EVENT_MODELS,
} from './lib/load-data';

export type { EventSlotLoadDomainInput, EventTicketLoadDomainInput } from './lib/load-data';

export type {
  PosOrderActionOverrides,
  PosOrderLinePartnerInfo,
  PosRegistrationStatus,
  PosRegistrationStatusInput,
  RelationValues,
} from './lib/event-registration';

export {
  buildRegistrationPosOrderAction,
  computePosRegistrationStatus,
  hasEventRegistrationOrder,
  populateRegistrationCreationVals,
  uncomputeRegistrationRelations,
} from './lib/event-registration';

export type {
  EventSeatsSnapshot,
  EventSeatsUpdate,
  SeatUpdateTargets,
  SeatUpdates,
} from './lib/pos-config';

export { buildEventSeatsUpdate, planSeatUpdates } from './lib/pos-config';

export type {
  AttendeeCountOrder,
  OrderLineCommand,
  PaidOrder,
  PaidOrderLine,
  PaidOrderRegistration,
  PlanRefundCancellationsInput,
  PrintableOrderLine,
  RefundedOrderLineInfo,
} from './lib/pos-order';

export {
  collectOrderEventRegistrationIds,
  computeAttendeeCount,
  planPaidOrderBadgeEmails,
  planRefundEventCancellations,
} from './lib/pos-order';
