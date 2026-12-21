// Public entry point: pure ports of Odoo 20 website_payment behavior
// (website-aware provider filtering, base URL priority, provider copy website
// propagation, the installed-providers settings domain, the payment snippet
// method selection and the website id forwarded by the payment controllers).
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// writes, controllers, views, data and frontend assets are not ported;
// docs/diff/website-payment.md maps every method to ported, gap or out of
// scope.

export type { BaseUrlInput } from './lib/base-url';
export { resolveBaseUrl } from './lib/base-url';

export type { Domain, DomainLeaf } from './lib/domain';
export { andDomains } from './lib/domain';

export { iriToUri } from './lib/iri';

export { castAsInt } from './lib/python-int';

export type {
  AvailabilityEntry,
  AvailabilityReport,
  WebsiteProviderRecord,
} from './lib/provider-filter';
export { filterProvidersForWebsite, INCOMPATIBLE_WEBSITE_REASON } from './lib/provider-filter';

export type { ProviderCopySource, ProviderCopyTarget, WebsiteIdWrite } from './lib/provider-copy';
export { planWebsiteIdCopy } from './lib/provider-copy';

export { installedProvidersWebsiteDomain, websiteIdDomain } from './lib/settings-domain';

export type {
  PaymentMethodRecord,
  SupportedPaymentMethodsInput,
} from './lib/supported-payment-methods';
export {
  deduplicatePaymentMethodsByCode,
  expandPrimaryPaymentMethods,
  selectSupportedPaymentMethods,
  sortPaymentMethodsByDisplayOrder,
  supportedPaymentMethodsCacheControl,
} from './lib/supported-payment-methods';

export type { WebsiteIdContext } from './lib/website-context';
export { withWebsiteId } from './lib/website-context';
