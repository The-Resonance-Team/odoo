// Public entry point: pure ports of Odoo 20 pos_event_sale. Implementation
// lives in lib/ and is private (packages/README.md). The PosStore browser
// services, ORM records, SQL report view, assets and translations are not
// ported; docs/diff/pos_event_sale.md maps every method.

export type { PosDataModel } from './lib/pos-data-fields';
export { extendPosDataFields, POS_DATA_FIELDS } from './lib/pos-data-fields';

export type {
  PosRegistrationStatus,
  PosRegistrationStatusInput,
  SaleStatus,
} from './lib/registration-status';
export { computePosRegistrationStatus, POS_PAID_ORDER_STATES } from './lib/registration-status';

export type { PosSaleReportField, PosSaleReportLine, PosSaleReportPrices } from './lib/report';
export {
  computePosSaleReportPrices,
  isLinkedToPosOrderLine,
  isPosEventSaleLine,
  POS_EVENT_SALE_REPORT_FIELDS,
  POS_EVENT_SALE_REPORT_SOURCES,
} from './lib/report';

export type {
  PosLineValues,
  SaleOrderLineData,
  SaleOrderLineRef,
  SettledPosLine,
  TicketSeatsAvailability,
} from './lib/pos-store';
export {
  applyEventTicketToLine,
  checkTicketSeatsAvailability,
  mergeRegistrationAnswers,
  missingEventTicketIds,
  registrationQuantity,
  selectSettledAttendeeLines,
  shouldRegisterSettledAttendees,
} from './lib/pos-store';
