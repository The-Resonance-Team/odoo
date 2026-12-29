// Public entry point: pure ports of Odoo 20 website_partnership behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// controller, the website views, templates and assets, and the publish tour
// stay with the caller; docs/diff/website_partnership.md maps every method to
// ported, gap or out of scope.

export type {
  GradeFilter,
  GradeGroup,
  GradeRef,
  KeepPartnersUrlInput,
  PartnerCard,
  PartnerFilterInput,
  PartnerFilterPlan,
  PartnerGradeGroup,
  PartnerSearchGroup,
  PartnerSearchWindow,
  PartnersEmptyState,
  PartnersPagerInput,
  PartnersPagerPlan,
} from './lib/partners';
export {
  ALL_CATEGORIES_GRADE_ID,
  basePartnerFilterPlan,
  backToPartnersUrl,
  companiesOnlyPartners,
  DEFAULT_REFERENCES_PER_PAGE,
  gradeFilterLabel,
  gradeFilters,
  groupPartnersByGrade,
  keepPartnersUrl,
  PAGER_SCOPE,
  PARTNER_SEARCH_FIELDS,
  PARTNER_SEARCH_ORDER,
  partnerDetailUrl,
  partnerSearchWindow,
  PARTNERS_PATH,
  partnersEmptyState,
  partnersPagerPlan,
  REFERENCES_PER_PAGE,
  requestedGradeId,
} from './lib/partners';

export type { PartnerImageFormat, PartnerImageFormatKey } from './lib/settings';
export {
  DEFAULT_PARTNER_IMAGE_HEIGHT,
  PARTNER_IMAGE_FORMATS,
  partnerContactDetails,
  partnerImageHeight,
  SETTINGS_VIEWS,
} from './lib/settings';

export type { SuggestedController } from './lib/grade';
export {
  DEFAULT_GRADE_IS_PUBLISHED,
  gradeWebsiteUrl,
  PARTNERS_PAGE_TITLE,
  suggestedControllers,
} from './lib/grade';
