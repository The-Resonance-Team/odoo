// Public entry point: pure ports of Odoo 20 website_event_booth_sale booth
// registration decisions. Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/website_event_booth_sale.md maps every
// method.

export type {
  BoothRegistrationConfirmInput,
  BoothRegistrationConfirmOutcome,
} from './lib/booth-registration';
export {
  hasPaymentStep,
  hasPaymentStepForCategories,
  planBoothRegistrationConfirm,
} from './lib/booth-registration';
