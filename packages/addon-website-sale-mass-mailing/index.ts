// Public entry point: pure ports of Odoo 20 website_sale_mass_mailing.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_sale_mass_mailing.md maps every method to ported, gap or
// out of scope.

export type { NewsletterViewActivation } from './lib/newsletter-settings';
export {
  computeIsNewsletterEnabled,
  NEWSLETTER_FORM_FIELD,
  NEWSLETTER_VIEW_XMLID,
  planNewsletterViewActivation,
  shouldShowCheckoutNewsletterCheckbox,
} from './lib/newsletter-settings';

export type {
  CheckoutAddressValues,
  NewsletterSubscriptionArguments,
} from './lib/checkout-subscription';
export {
  planNewsletterSubscription,
  shouldSubscribeToNewsletter,
} from './lib/checkout-subscription';

export type { ProductSnapshotRecord } from './lib/product-snapshot';
export {
  BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS,
  PRODUCT_SNAPSHOT_SNIPPET_INFO_FIELDS,
  productSnapshotHref,
  withWebsiteAbsoluteUrlField,
} from './lib/product-snapshot';
