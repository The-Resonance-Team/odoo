// Public entry point: pure ports of Odoo 20 website_event_booth_sale behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event-booth-sale.md maps every method to ported, gap or
// out of scope. The HTTP routes, cart/checkout flow, ORM writes, views and
// frontend JS are not ported.

export type {
  BoothForOrderLine,
  BoothRegistrationCommand,
  BoothRegistrationCreateValues,
  CartBoothLine,
  ExistingBoothRegistration,
  OrderLineForBoothUpdate,
  PrepareOrderLineUpdateValuesInput,
  PrepareOrderLineUpdateValuesResult,
  PrepareOrderLineValuesInput,
  VerifyUpdatedQuantityInput,
  VerifyUpdatedQuantityResult,
} from './lib/sale-order';
export {
  BOOTH_PRODUCT_MISMATCH,
  BOOTH_QUANTITY_CHANGE_WARNING,
  filterCartProductLinesByBooth,
  prepareOrderLineUpdateValues,
  prepareOrderLineValues,
  verifyUpdatedQuantity,
} from './lib/sale-order';

export type { NameShortInput } from './lib/sale-order-line';
export { computeNameShort } from './lib/sale-order-line';

export { getProductTypesAllowZeroPrice } from './lib/product';

export type { BoothRegistrationConfirmAction } from './lib/checkout';
export {
  computeContactFormHasPaymentStep,
  computeMainValuesHasPaymentStep,
  planBoothRegistrationConfirm,
} from './lib/checkout';
