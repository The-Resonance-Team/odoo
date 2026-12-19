// Public entry point: pure ports of Odoo 20 website_links behavior, the
// link.tracker short-URL host compute and statistics action, the WebsiteUrl
// controller decisions, and the base-URL and URL-join helpers they rely on.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// routes, ORM reads and writes, views and frontend assets are not ported;
// docs/diff/website-links.md maps every method to ported, gap or out of scope.

export type { UrlJoinErrorCode } from './lib/urls';
export { urlJoin, UrlJoinError } from './lib/urls';

export type { BaseUrlEnv, BaseUrlRecord, CompanyRef, WebsiteRef } from './lib/base-url';
export { getBaseUrl } from './lib/base-url';

export type { ShortUrlHostInput, UrlAction } from './lib/link-tracker';
export { computeShortUrlHost, visitPageStatisticsAction } from './lib/link-tracker';

export type {
  AddCodeInput,
  AddCodePlan,
  ShortenUrlDecision,
  ShortenUrlPageInput,
  StatisticsPageDecision,
  StatisticsPageInput,
} from './lib/controller';
export {
  decideShortenUrl,
  decideStatisticsPage,
  planAddCode,
  shortenUrlPageValues,
} from './lib/controller';
