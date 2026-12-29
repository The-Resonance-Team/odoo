// Public entry point: pure ports of Odoo 20 website_crm_partner_assign
// behavior (resellers: partner grades, lead forwarding and the /partners and
// /my portal pages). Implementation lives in lib/ and is private
// (packages/README.md). Models, tables, controllers, views, assets,
// translations and DML are not ported; docs/diff/website_crm_partner_assign.md
// maps every method.

export type { Domain, DomainExpression, DomainLeaf, DomainOperator } from './lib/domain';

export type {
  ActionAssignPartnerPlan,
  AssignedSalesmanLead,
  AssignmentLead,
  AssignmentPartner,
  BusNotification,
  CountryLead,
  CountryLeadSplit,
  DatePartnerAssignInput,
  PartnerAssignmentInput,
  PartnerAssignmentStep,
  SalesmanLeadGroup,
} from './lib/lead-assignment';
export {
  appendMergePartnerFields,
  buildNoCountryNotification,
  computeActionAssignPartner,
  computeDatePartnerAssign,
  CRM_LEAD_MERGE_PARTNER_FIELDS,
  groupLeadsByAssignedSalesman,
  planPartnerAssignment,
  splitLeadsByCountry,
} from './lib/lead-assignment';

export type {
  GeoLocalizeAddress,
  GeoLocalizeCandidate,
  GeoLocalizeLead,
  PartnerCoordinates,
} from './lib/geo-localize';
export {
  addPartnerCoordinates,
  buildPartnerCoordinates,
  selectLeadsForGeoLocalize,
} from './lib/geo-localize';

export type {
  GeoPartner,
  GeoPartnerFilterQuery,
  GeoSearchBox,
  GeoSearchLead,
  SearchGeoPartnerInput,
  SearchGeoPartnerLead,
  WeightedPartner,
} from './lib/geo-partner';
export {
  filterGeoPartners,
  GEO_PARTNER_SEARCH_BOXES,
  searchGeoPartner,
  selectGeoPartners,
  weightedPartnerChoice,
} from './lib/geo-partner';

export type {
  ModelAccessCheck,
  PartnerCommand,
  PartnerContactUpdateInput,
  PartnerDeclineInput,
  PartnerDeclineResult,
  PartnerDeclineValues,
  PortalWriteAccessInput,
  TagCommand,
  WriteValueEntry,
} from './lib/lead-portal';
export {
  buildPartnerInterestedMessage,
  checkPortalWriteAccess,
  collectPortalWriteMany2oneChecks,
  computePartnerDecline,
  decidePartnerContactUpdate,
  PORTAL_WRITE_ACCESS_ERROR,
} from './lib/lead-portal';

export type {
  ActivityValues,
  LeadPortalActivityUpdate,
  LeadPortalUpdateInput,
  LeadPortalUpdateResult,
  LeadPortalValues,
  OpportunityAccessInput,
  PortalOpportunityFormValues,
  PortalOpportunityResult,
  PortalOpportunityValues,
} from './lib/lead-portal-update';
export {
  canCreatePortalOpportunity,
  computeLeadPortalUpdate,
  computePortalOpportunityValues,
  PORTAL_CONTACT_DETAIL_FIELDS,
  validatePortalContactDetails,
} from './lib/lead-portal-update';

export type {
  LeadAccessAction,
  LeadAccessActionInput,
  MailOperation,
  MailOperationDomain,
} from './lib/lead-access';
export { computeLeadAccessAction, computeMailMessageOperations } from './lib/lead-access';

export type {
  AssignedPartnerCountRow,
  ContactOpportunityInput,
  GeoLocalizePartner,
  OpportunityCountInput,
  OpportunityGroupRow,
  PartnerDefaultInput,
  PartnerWriteInput,
} from './lib/partner';
export {
  computeImplementedPartnerCount,
  computeOpportunityCounts,
  computePartnerDefaultValues,
  computePartnerWeight,
  isContactOpportunity,
  PARTNER_ADDRESS_FIELDS,
  PARTNER_GRADE_WEIGHT_DEFAULT,
  selectPartnersToGeoLocalize,
} from './lib/partner';

export type { PortalCardVisibilityInput } from './lib/portal-entry';
export { filterVisiblePortalCards } from './lib/portal-entry';

export type { SuggestedController } from './lib/website';
export { appendResellerSuggestedController, RESELLER_SUGGESTED_CONTROLLER } from './lib/website';

export type {
  AssignationLine,
  AssignationLineCommand,
  ForwardDefaultInput,
  ForwardDefaultValues,
  ForwardLead,
  ForwardPartner,
  ForwardType,
  SelectionEntry,
} from './lib/forward-wizard';
export {
  convertToAssignationLine,
  defaultForwardType,
  FORWARD_TYPE_SELECTION,
  getLeadPortalUrl,
  computeForwardAssignationDefaults,
} from './lib/forward-wizard';

export type {
  ForwardAssignationLine,
  ForwardLinePartner,
  ForwardPartnerGroup,
  ForwardWriteValues,
  LeadOnchangeValues,
  LocationLead,
  LocationPartner,
  MissingEmailInput,
  MissingEmailResult,
  PartnerAssignedOnchangeInput,
  PartnerAssignedOnchangeValues,
  PartnerInPortalInput,
  PortalContact,
} from './lib/forward-grouping';
export {
  applyLeadOnchange,
  applyPartnerAssignedOnchange,
  collectMissingPartnerEmails,
  computeForwardWriteValues,
  computePartnerInPortal,
  groupAssignationLinesByPartner,
} from './lib/forward-grouping';

export type {
  OpportunityFilterInput,
  PortalCounterValues,
  PortalDomainLeaf,
  ResolvedOpportunityFilter,
  ResolvedSorting,
  SearchbarSorting,
} from './lib/portal-routes';
export {
  activityTypesDomain,
  appendDomain,
  buildCreateDateDomain,
  isPortalRecordType,
  myLeadDomain,
  myOpportunityDomain,
  OPPORTUNITY_STAGES_ORDER,
  opportunityStagesDomain,
  PORTAL_LEADS_SORTINGS,
  PORTAL_OPPORTUNITIES_SORTINGS,
  preparePortalCounterValues,
  resolveOpportunityFilter,
  resolveSorting,
} from './lib/portal-routes';

export type {
  CountryFallbackInput,
  CountryFallbackResult,
  CountryGroup,
  GmapDomainsInput,
  PartnerCountryOption,
  PartnerSitemapInput,
  SitemapLocation,
} from './lib/partners-page';
export {
  buildCountryGroupsDomain,
  buildGradesDomain,
  buildPartnerCountryOptions,
  buildPartnerSitemapLocations,
  computeCountryFallback,
  computeGmapDomains,
  computePartnersDetailValues,
  PARTNER_SEARCH_FIELDS,
  PARTNER_SITEMAP_BASE_DOMAIN,
  PARTNERS_REFERENCES_PER_PAGE,
  PARTNERS_SEARCH_ORDER,
  resolveCurrentIndustry,
} from './lib/partners-page';

export type { KeepPartnersUrl, PartnersDomainInput, PartnersPager } from './lib/partners-values';
export {
  buildKeepPartnersUrl,
  buildPartnersPager,
  buildPartnersUrl,
  buildPartnersUrlArgs,
  computePartnersDomain,
  KEEP_PARTNERS_POST_KEYS,
} from './lib/partners-values';

export type { DateLike, NextActivityDecision, NextActivityInput } from './lib/interaction';
export {
  canConfirmInterestedPartner,
  checkAndParseDate,
  computeInterestedErrorDisplay,
  computeOpportunityTitle,
  computeStateVisibility,
  decideNextActivity,
  hasGoogleMapsApiKey,
} from './lib/interaction';
