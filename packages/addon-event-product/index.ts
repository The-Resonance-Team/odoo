// Public entry point: pure ports of Odoo 20 event_product behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/event-product.md maps every method. The ORM writes, the product
// default column initialization, mail/UTM wiring, views, data and assets are
// not ported.

export type {
  TicketAdditionalProductReduceInput,
  TicketDescriptionInput,
  TicketPriceInput,
  TicketPriceReduceInput,
  TicketPriceReduceValues,
  TicketTotalPriceInput,
} from './lib/event-type-ticket';
export {
  computeTicketDescription,
  computeTicketPrice,
  computeTicketPriceReduce,
  computeTicketTotalPrice,
  getEventTicketFieldsWhitelist,
} from './lib/event-type-ticket';

export type {
  AdditionalProductPriceLine,
  AdditionalProductTaxLine,
  TicketSaleAvailableInput,
  TotalPriceInclInput,
  TotalPriceReduceTaxIncInput,
} from './lib/event-event-ticket';
export {
  computeTicketSaleAvailable,
  computeTotalPriceIncl,
  computeTotalPriceReduceTaxInc,
} from './lib/event-event-ticket';

export type { ProductFormulaFields, TaxIncludedInput, TicketTaxes } from './lib/tax-included';
export { computeTaxIncluded } from './lib/tax-included';

export type {
  RegistrationStatusInput,
  RegistrationStatusValues,
  SaleStatus,
} from './lib/event-registration';
export { computeRegistrationStatus } from './lib/event-registration';

export type { ProductEventTicketInput } from './lib/product-event-ticket';
export {
  checkEventTicketServiceTracking,
  EVENT_SERVICE_TRACKING,
  EVENT_SERVICE_TRACKING_LABEL,
  getServiceTrackingBlacklist,
  SERVICE_TRACKING_FIELD_LABEL,
} from './lib/product-event-ticket';
