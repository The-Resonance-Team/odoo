// Public entry point: pure ports of Odoo 20 website_event_exhibitor
// controller and browser decisions. Implementation lives in lib/ and is
// private (packages/README.md). docs/diff/website_event_exhibitor.md maps
// every method.

export {
  buildExhibitorsSearchDomain,
  buildOtherSponsorsDomain,
  categorizeSponsors,
  collectSearchIds,
  collectSponsorFilterValues,
  compareOtherSponsors,
  compareSponsorsForCategory,
  defaultExhibitorSearches,
  FRONTEND_EXHIBITOR_TYPES,
  getEventSponsorsBaseDomain,
  OTHER_SPONSORS_LIMIT,
  parseLiteralIdList,
  parseWidescreenOption,
} from './lib/exhibitor-controller';
export type {
  ExhibitorSearches,
  ExhibitorsSearchDomainInput,
  OtherSponsorSortValues,
  SponsorBaseDomainInput,
  SponsorCategoryEntry,
  SponsorCategoryGroup,
  SponsorFilterEntry,
  SponsorFilterValues,
  SponsorSortValues,
} from './lib/exhibitor-controller';

export {
  EXHIBITOR_CONNECT_SELECTOR,
  shouldOpenExhibitorConnectDialog,
} from './lib/exhibitor-connect';
export type { ExhibitorConnectState } from './lib/exhibitor-connect';
