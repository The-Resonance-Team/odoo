// Public entry point: pure ports of Odoo 20 website_customer behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// fields, controllers, routes, QWeb views, assets and the OWL option component
// are not ported; docs/diff/website_customer.md maps every method to ported,
// gap or out of scope.

export type { Domain, DomainItem, DomainLeaf } from './lib/domain';

export type { QueryParamValue, QueryParams } from './lib/http';
export { encodeQueryString, searchPath } from './lib/http';

export type { PartnerTagClassname, PartnerTagField } from './lib/partner-tag';
export {
  CONTACTS_MENU_XMLID,
  PARTNER_TAG_CLASSNAME_HELP,
  PARTNER_TAG_CLASSNAME_SELECTION,
  PARTNER_TAG_DEFAULTS,
  PARTNER_TAG_FIELDS,
} from './lib/partner-tag';

export type { SuggestedController } from './lib/website';
export {
  getSuggestedControllers,
  REFERENCES_CONTROLLER_LABEL,
  REFERENCES_CONTROLLER_MODULE,
} from './lib/website';

export type { GmapFilterParams } from './lib/gmap';
export { CUSTOMERS_GMAP_TEMPLATE, getGmapDomains, hasGoogleMapsApiKey } from './lib/gmap';

export type {
  CustomerDetailInput,
  CustomerDetailPlan,
  CustomerPageState,
  CustomerPageStateInput,
  CustomerSearchParams,
} from './lib/customers';
export {
  CUSTOMERS_PAGER_SCOPE,
  CUSTOMER_TAG_ORDER,
  REFERENCES_PER_PAGE,
  buildCustomerDomain,
  customerPageState,
  customerTagDomain,
  customersUrl,
  planCustomerDetail,
} from './lib/customers';

export type {
  CountryFilterResolution,
  CountryGroup,
  FilterOption,
  IndustryGroup,
  SelectedIndustry,
} from './lib/customer-filters';
export {
  ALL_COUNTRIES_LABEL,
  ALL_INDUSTRIES_LABEL,
  buildCountryOptions,
  buildIndustryOptions,
  mergeIndustryGroup,
  resolveCountryFilter,
  withIndustryFilter,
} from './lib/customer-filters';

export type { SitemapEntry, SitemapIndustryInput } from './lib/sitemap';
export { SITEMAP_COUNTRY_DOMAIN, sitemapIndustryEntries } from './lib/sitemap';
