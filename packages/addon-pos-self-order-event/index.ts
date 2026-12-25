// Public entry point: pure ports of Odoo 20 pos_self_order_event that are not
// the event page or the order-line validation.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/pos_self_order_event.md maps every method. The event page is
// ./event-page and the order-line checks are ./order.

export type { CanReturnContentInput } from './lib/event-event';
export { canReturnContent, EVENT_IMAGE_FIELDS, extendPosSelfDataFields } from './lib/event-event';

export { extendSelfDataModels, POS_SELF_EVENT_DATA_MODELS } from './lib/pos-config';

export type {
  RegistrationDataParams,
  RegistrationsDataResponse,
  SlotAvailabilityParams,
} from './lib/controller';
export {
  buildRegistrationsDataResponse,
  checkRegistrationDataParams,
  checkSlotAvailabilityParams,
} from './lib/controller';

export type { ProductSelectionPlan } from './lib/product-card';
export { planProductSelection, ticketAvailabilityText } from './lib/product-card';

export type { PosCategoryProduct } from './lib/pos-category';
export { filterAssociatedProducts } from './lib/pos-category';

export type { CartLine, CartQuantityPlan } from './lib/cart';
export { planCartQuantityChange } from './lib/cart';

export type { ConfirmationOrder, ConfirmationOrderLine } from './lib/confirmation';
export { hasEventTicket } from './lib/confirmation';

export type { EventCustomValues } from './lib/card-utils';
export { applyEventOrderLineValues } from './lib/card-utils';

export type { AddToCartInput, AddToCartPlan, EventImage } from './lib/self-order-service';
export {
  EVENT_PLACEHOLDER_IMAGE,
  eventImageUrl,
  planSelfOrderAddToCart,
} from './lib/self-order-service';

export type { EventTicketsInfo, RegistrationsDataLine } from './lib/order-history';
export { buildMyTicketsUrl, buildRegistrationsDataRequest } from './lib/order-history';

export type {
  EventQuestion,
  EventSummary,
  EventTicket,
  SlotTicketAvailability,
  SlotTicketAvailabilities,
  TicketDetail,
  TicketDetails,
  TicketForm,
  TicketQuantities,
} from './lib/types';
