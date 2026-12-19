// Public entry point: pure ports of Odoo 20 website_event_sale behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event-sale.md maps every method to ported, gap or out of
// scope. The ORM writes, controllers, report SQL, data, views and frontend
// assets are not ported.

export { EventSaleUserError } from './lib/errors';

export type { TicketDiscountInput } from './lib/event-ticket';
export { shouldShowTicketDiscount } from './lib/event-ticket';

export type { OfferJsonldValsInput, WebsiteTaxDisplay } from './lib/event-event';
export { buildOfferJsonldVals } from './lib/event-event';

export type {
  EventSaleWarning,
  EventSaleWarningInput,
  PricelistAppliedOn,
} from './lib/product-pricelist';
export {
  computeEventSaleWarning,
  EVENT_TICKET_MIN_QUANTITY_WARNING,
} from './lib/product-pricelist';

export type { CanReturnContentInput, PlaceholderFilenameInput } from './lib/product';
export {
  canReturnProductContent,
  EVENT_TICKET_IMAGE_FIELDS,
  EVENT_TICKET_PLACEHOLDER_FILENAME,
  getProductPlaceholderFilename,
  getProductTypesAllowZeroPrice,
} from './lib/product';

export type {
  NameShortInput,
  ReorderAllowedInput,
  SellableInput,
  StrikethroughPriceInput,
} from './lib/sale-order-line';
export {
  computeNameShort,
  isReorderAllowed,
  isSellable,
  shouldShowStrikethroughPrice,
} from './lib/sale-order-line';

export type {
  CartLineFilter,
  CartProductLine,
  OrderLineTicket,
  PrepareOrderLineValuesInput,
} from './lib/cart-lines';
export { filterCartProductLines, prepareOrderLineValues } from './lib/cart-lines';

export type {
  QuantityEvent,
  QuantityOrderLine,
  QuantitySlot,
  QuantityTicket,
  VerifyUpdatedQuantityInput,
  VerifyUpdatedQuantityResult,
} from './lib/cart-quantity';
export { MANUAL_QUANTITY_WARNING, verifyUpdatedQuantity } from './lib/cart-quantity';

export type {
  CartLineEventRef,
  PlanRegistrationCancellationInput,
  RegistrationForCancellation,
  UpdatedCartLine,
} from './lib/registration-cancellation';
export { planRegistrationCancellation } from './lib/registration-cancellation';

export type {
  AbandonedCartFollowupInput,
  CartLineWarning,
  CartReadyInput,
  CartReadyResult,
  CheckoutEvent,
  CheckoutRegistration,
  CustomerAddressLine,
  EventLine,
  NeedsCustomerAddressInput,
} from './lib/checkout';
export {
  canSendAbandonedCartFollowup,
  checkCartReadyForCheckout,
  needsCustomerAddress,
} from './lib/checkout';
