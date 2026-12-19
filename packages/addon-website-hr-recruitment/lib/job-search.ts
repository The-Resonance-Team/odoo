// Pure ports of the website_hr_recruitment search integration.
// Source: odoo-old/addons/website_hr_recruitment/models/hr_job.py:100-164 and
// models/website.py:10-25 (pinned Odoo 20 checkout), plus the website domain
// helper they depend on (addons/website/models/website.py:118-119).
// The search execution, the sudo() and the rendering stay in the caller.

/** One Odoo domain leaf, e.g. `['website_id', 'in', [false, 3]]`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** `website.website_domain()` (addons/website/models/website.py:118-119). */
export function websiteDomain(websiteIds: readonly bigint[]): DomainLeaf {
  return ['website_id', 'in', [false, ...websiteIds]];
}

/**
 * Python `int()` for the id values Odoo receives from the query string: a
 * number is truncated and an integer string is parsed; anything else raises
 * like Python's ValueError.
 */
export function toOdooInt(value: number | string): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`invalid literal for int(): ${value}`);
    }
    return Math.trunc(value);
  }
  const text = value.trim();
  if (!/^[+-]?\d+$/.test(text)) {
    throw new TypeError(`invalid literal for int(): ${value}`);
  }
  return Number.parseInt(text, 10);
}

export interface JobSearchOptions {
  readonly countryId?: number | string | null;
  readonly departmentId?: number | string | null;
  readonly officeId?: number | string | null;
  readonly employeeTypeId?: number | string | null;
  readonly isRemote?: boolean;
  readonly isOtherDepartment?: boolean;
  readonly isUntyped?: boolean;
}

export interface SearchFieldMapping {
  readonly name: string;
  readonly type: 'text';
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

export interface JobSearchDetail {
  readonly model: 'hr.job';
  readonly requiresSudo: boolean;
  readonly baseDomain: readonly DomainLeaf[];
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SearchFieldMapping>>;
  readonly icon: 'work';
  readonly groupName: string;
  readonly sequence: 90;
}

/**
 * `_search_get_detail` (models/hr_job.py:100-150): the base website domain
 * plus the active filters. A country filter needs sudo (the address country is
 * not readable by the public group), so a non-recruitment user also gets a
 * published-only leaf. The `elif` branches mean an explicit id wins over the
 * "unset" flag.
 */
export function buildJobSearchDetail(input: {
  readonly websiteIds: readonly bigint[];
  readonly options: JobSearchOptions;
  readonly hasRecruitmentGroup: boolean;
  readonly groupName?: string;
}): JobSearchDetail {
  const { options } = input;
  let requiresSudo = false;
  const baseDomain: DomainLeaf[] = [websiteDomain(input.websiteIds)];

  if (options.countryId) {
    baseDomain.push(['address_id.country_id', '=', toOdooInt(options.countryId)]);
    requiresSudo = true;
  }
  if (options.departmentId) {
    baseDomain.push(['department_id', '=', toOdooInt(options.departmentId)]);
  } else if (options.isOtherDepartment) {
    baseDomain.push(['department_id', '=', null]);
  }
  if (options.officeId) {
    baseDomain.push(['address_id', '=', toOdooInt(options.officeId)]);
  } else if (options.isRemote) {
    baseDomain.push(['address_id', '=', null]);
  }
  if (options.employeeTypeId) {
    baseDomain.push(['employee_type_id', '=', toOdooInt(options.employeeTypeId)]);
  } else if (options.isUntyped) {
    baseDomain.push(['employee_type_id', '=', null]);
  }

  if (requiresSudo && !input.hasRecruitmentGroup) {
    // Rule must be reinforced because of sudo (models/hr_job.py:128-130).
    baseDomain.push(['website_published', '=', true]);
  }

  return {
    model: 'hr.job',
    requiresSudo,
    baseDomain,
    searchFields: ['name', 'description'],
    fetchFields: ['name', 'website_url', 'description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: { name: 'address', type: 'text' },
      description: { name: 'description', type: 'text', html: true, match: true },
    },
    icon: 'work',
    groupName: input.groupName ?? 'Jobs',
    sequence: 90,
  };
}

export interface JobAddress {
  readonly city: string | null;
  readonly stateName: string | null;
  readonly countryName: string | null;
}

export interface JobSearchResultRow {
  readonly id: bigint;
  readonly address?: JobAddress | string | null;
  readonly [key: string]: unknown;
}

/** The address label of `_search_render_results` (models/hr_job.py:159-163). */
export function computeAddressLabel(address: JobAddress): string {
  return [address.city, address.stateName, address.countryName].filter(Boolean).join(', ');
}

/**
 * `_search_render_results` (models/hr_job.py:152-164): a job with an address
 * gets the joined city/state/country label; a job without one keeps its row
 * untouched. Input order is preserved.
 */
export function renderJobSearchResults(rows: readonly JobSearchResultRow[]): JobSearchResultRow[] {
  return rows.map((row) =>
    row.address && typeof row.address === 'object'
      ? { ...row, address: computeAddressLabel(row.address) }
      : { ...row },
  );
}

export interface SearchScope {
  readonly label: string;
  readonly url: string;
}

/** `_get_search_scopes` (models/website.py:15-19): the jobs scope is added. */
export function getSearchScopes(
  existing: Readonly<Record<string, SearchScope>>,
  jobsLabel = 'Jobs',
): Record<string, SearchScope> {
  return { ...existing, jobs: { label: jobsLabel, url: '/jobs' } };
}

export const JOB_SEARCH_TYPES = ['jobs', 'hr_job', 'all'] as const;

/** The `search_type in ['jobs', 'hr_job', 'all']` guard (models/website.py:23). */
export function shouldAppendJobSearchDetail(searchType: string): boolean {
  return (JOB_SEARCH_TYPES as readonly string[]).includes(searchType);
}

/** `_search_get_details` (models/website.py:21-25): append the job detail. */
export function appendJobSearchDetail<T>(
  details: readonly T[],
  searchType: string,
  jobDetail: T,
): T[] {
  return shouldAppendJobSearchDetail(searchType) ? [...details, jobDetail] : [...details];
}

export interface SuggestedController {
  readonly label: string;
  readonly url: string;
  readonly module: string;
}

/**
 * `get_suggested_controllers` (models/website.py:10-13): append
 * `(_('Jobs'), ir.http._url_for('/jobs'), 'website_hr_recruitment')`.
 */
export function appendJobsSuggestedController(
  existing: readonly SuggestedController[],
  jobsUrl: string,
  jobsLabel = 'Jobs',
): SuggestedController[] {
  return [...existing, { label: jobsLabel, url: jobsUrl, module: 'website_hr_recruitment' }];
}
