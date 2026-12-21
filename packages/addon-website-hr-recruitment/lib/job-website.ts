// Pure ports of the website_hr_recruitment job URL, publication and
// website-action decisions.
// Source: odoo-old/addons/website_hr_recruitment/models/hr_job.py,
// models/hr_applicant.py and models/website_published_multi_mixin.py
// (pinned Odoo 20 checkout). The ORM searches, writes and the website client
// action stay in the caller: these functions only decide the value Odoo would
// compute.

import { urlJoin } from './odoo-url';

/**
 * `_compute_full_url` (models/hr_job.py:73-76):
 * `url_join(job.get_base_url(), job.website_url or '/jobs')`. An empty or unset
 * website URL falls back to the jobs listing path.
 */
export function computeFullUrl(baseUrl: string, websiteUrl: string | null | undefined): string {
  return urlJoin(baseUrl, websiteUrl || '/jobs');
}

/**
 * `_compute_website_url` (models/hr_job.py:85-91): a saved job gets
 * `/jobs/<slug>`; a newId record (no id) keeps the super value, represented
 * here by null.
 */
export function computeWebsiteUrl(recordId: bigint | null, slug: string): string | null {
  return recordId ? `/jobs/${slug}` : null;
}

/**
 * `_onchange_website_published` (models/hr_job.py:78-83): `is_published`
 * mirrors `website_published` on the onchange.
 */
export function computeIsPublishedFromWebsitePublished(websitePublished: boolean): boolean {
  return websitePublished;
}

export interface JobArchivePlan {
  /** Ids of the jobs matched by `filtered('active')`, in input order. */
  readonly ids: readonly bigint[];
  /** The write values; Odoo writes them on the filtered recordset. */
  readonly values: { readonly website_published: false; readonly publish_on: false };
}

/**
 * `action_archive` (models/hr_job.py:96-98): active jobs are written
 * `{'website_published': False, 'publish_on': False}` before the archive. The
 * write is issued even for an empty recordset, so the values are always
 * returned.
 */
export function planJobArchiveWrite(
  jobs: readonly { readonly id: bigint; readonly active: boolean }[],
): JobArchivePlan {
  return {
    ids: jobs.filter((job) => job.active).map((job) => job.id),
    values: { website_published: false, publish_on: false },
  };
}

export interface WebsiteRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

export type OpenWebsiteAction =
  | { readonly kind: 'default' }
  | { readonly kind: 'client-action'; readonly websiteId: bigint; readonly url: string }
  | { readonly kind: 'error'; readonly message: string };

export const NO_WEBSITE_FOR_COMPANY_MESSAGE =
  'No website found for the company. Please create a website for this company to be able to open the job offer on the website.';

/**
 * `open_website_url` (models/website_published_multi_mixin.py:11-20): an
 * `hr.job` without a website opens the first website of its company in the
 * website client action (`get_client_action(website_url, False, website_id)`);
 * no website for the company raises a UserError. Every other record falls back
 * to the mixin implementation.
 */
export function planOpenWebsiteUrl(input: {
  readonly modelName: string;
  readonly websiteId: bigint | null;
  readonly companyId: bigint | null;
  /** `website.search([('company_id', '=', company_id)], limit=1)` order. */
  readonly websites: readonly WebsiteRef[];
  readonly websiteUrl: string;
}): OpenWebsiteAction {
  if (input.modelName !== 'hr.job' || input.websiteId) {
    return { kind: 'default' };
  }
  const website = input.websites.find((candidate) => candidate.companyId === input.companyId);
  if (!website) {
    return { kind: 'error', message: NO_WEBSITE_FOR_COMPANY_MESSAGE };
  }
  return { kind: 'client-action', websiteId: website.id, url: input.websiteUrl };
}

export type BreadcrumbItem = readonly [name: string, url: string];

/**
 * `_get_breadcrumb_items` (models/hr_job.py:166-171): the Jobs listing is
 * always appended, and a detail page adds the job name and website URL.
 */
export function getBreadcrumbItems(input: {
  readonly base: readonly BreadcrumbItem[];
  readonly isDetailPage: boolean;
  readonly name: string;
  readonly websiteUrl: string;
}): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [...input.base, ['Jobs', '/jobs']];
  if (input.isDetailPage) {
    items.push([input.name, input.websiteUrl]);
  }
  return items;
}

/**
 * `get_base_url` (models/hr_applicant.py:10-14): the applicant uses the job
 * website base URL when it has a job, else the super value.
 */
export function computeApplicantBaseUrl(input: {
  readonly jobBaseUrl: string | null;
  readonly fallbackBaseUrl: string;
}): string {
  return input.jobBaseUrl ?? input.fallbackBaseUrl;
}
