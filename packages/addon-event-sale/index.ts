// Public entry point: pure ports of Odoo 20 event_sale behavior (event sale
// pricing, sale order line event links and registration initialization,
// registration sale status, product template event tracking). Implementation
// lives in lib/ and is private (packages/README.md). The ORM writes, mail and
// UTM wiring are not ported; docs/diff/event-sale.md maps every method.

export type {
  CurrencyConverter,
  SalePriceSubtotalRow,
  SalePriceTotalEvent,
  SalePriceTotalInput,
} from './lib/event-event';
export {
  buildLinkedOrdersAction,
  buildSalePriceTotalDomain,
  computeSalePriceTotal,
} from './lib/event-event';

export type {
  CurrentUser,
  OrderLineRegistrationIds,
  RegistrationSaleLineValues,
  RegistrationSaleStatus,
  RegistrationStatusRecord,
  RegistrationStatusValues,
  RegistrationSummaryValues,
  SaleOrderLineLink,
  SaleOrderStatusRecord,
} from './lib/event-registration';
export {
  buildSaleOrderAction,
  computeRegistrationStatus,
  computeRegistrationSummary,
  getEventRegistrationIdsFromOrder,
  hasOrder,
  synchronizeSoLineValues,
} from './lib/event-registration';

export type { TicketDescriptionValues } from './lib/event-ticket';
export { computeTicketDescription } from './lib/event-ticket';

export { onchangeTypeEvent, prepareServiceTrackingTooltip } from './lib/product-template';

export type { AttendeeCountRow, EventOrderLine } from './lib/sale-order';
export {
  buildAttendeeListDomain,
  checkEventLinesConfigured,
  computeAttendeeCount,
  getPartnerIdToSync,
  getProductCatalogDomain,
} from './lib/sale-order';

export type {
  DisplayPriceInput,
  EventIdLine,
  EventRelatedLine,
  EventRelatedValues,
  EventTicketCheckLine,
  MultilineDescriptionSaleValues,
  ProductDisplayNameValues,
  ProductUomReadonlyPlan,
  RegistrationCreateValues,
  RegistrationInitLine,
  SolCurrencyConversion,
} from './lib/sale-order-line';
export {
  checkEventRegistrationTicket,
  computeDisplayPrice,
  computeEventId,
  computeEventRelated,
  computeProductDisplayName,
  convertToSolCurrency,
  getSaleOrderLineMultilineDescriptionSale,
  planInitRegistrations,
  planProductUomReadonly,
} from './lib/sale-order-line';
