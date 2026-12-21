// Public entry point: pure ports of the Odoo 20 website_hr_recruitment
// behavior (job URL, publication and website-action decisions; job and website
// search details; JobPosting JSON-LD; applicant form values; the recruitment
// source tracker URL; the field defaults). Implementation lives in lib/ and is
// private (packages/README.md). The ORM searches and writes, the HTTP
// controllers, views, mail and QWeb defaults are not ported;
// docs/diff/website-hr-recruitment.md maps every method to ported, gap or out
// of scope.

export { urlEncode, urlJoin } from './lib/odoo-url';

export type {
  BreadcrumbItem,
  JobArchivePlan,
  OpenWebsiteAction,
  WebsiteRef,
} from './lib/job-website';
export {
  computeApplicantBaseUrl,
  computeFullUrl,
  computeIsPublishedFromWebsitePublished,
  computeWebsiteUrl,
  getBreadcrumbItems,
  NO_WEBSITE_FOR_COMPANY_MESSAGE,
  planJobArchiveWrite,
  planOpenWebsiteUrl,
} from './lib/job-website';

export type {
  DomainLeaf,
  JobAddress,
  JobSearchDetail,
  JobSearchOptions,
  JobSearchResultRow,
  SearchFieldMapping,
  SearchScope,
  SuggestedController,
} from './lib/job-search';
export {
  appendJobSearchDetail,
  appendJobsSuggestedController,
  buildJobSearchDetail,
  computeAddressLabel,
  getSearchScopes,
  JOB_SEARCH_TYPES,
  renderJobSearchResults,
  shouldAppendJobSearchDetail,
  toOdooInt,
  websiteDomain,
} from './lib/job-search';

export type {
  CompanyRef,
  CountryRef,
  JobPostingValues,
  OdooDateValue,
  PostalAddressValues,
} from './lib/job-jsonld';
export {
  buildPostalAddressJsonld,
  employmentTypeForContract,
  getJobJsonldDict,
  prepareJobPostingJsonld,
  toIsoDatetime,
} from './lib/job-jsonld';

export type { RecruitmentStage, WebsiteFormFilterResult } from './lib/applicant-form';
export { filterWebsiteFormInput, selectRecruitmentStage } from './lib/applicant-form';

export type { TrackerUrlValues } from './lib/recruitment-source';
export { computeTrackerUrl } from './lib/recruitment-source';

export { DEFAULT_JOB_DESCRIPTION, DEFAULT_JOB_DETAILS } from './lib/job-defaults';
