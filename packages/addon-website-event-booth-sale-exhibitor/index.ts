// Public entry point: pure port of Odoo 20
// website_event_booth_sale_exhibitor behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_event_booth_sale_exhibitor.md maps every method. The ORM
// field storage, HTML sanitization, website tour and assets are not ported.

export type {
  SponsorBoothRegistrationSource,
  SponsorConfirmationField,
  SponsorConfirmationValues,
} from './lib/registration';
export {
  SPONSOR_CONFIRMATION_FIELDS,
  getBoothConfirmationFields,
  sponsorConfirmationValues,
  withSponsorConfirmationValues,
} from './lib/registration';
