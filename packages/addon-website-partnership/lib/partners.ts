// Pure port of the Odoo 20 `website_partnership` partner list controller
// (`controllers/main.py`). The ORM searches, `_read_group`, `ir.http._slug`,
// `website.pager` and the request stay with the caller: the functions below
// take their results and return the decisions and plans the controller makes.
//
// Source: odoo-old/addons/website_partnership/controllers/main.py:13-104

/** The partner list base path, shared by the pager, keep and card URLs (`:79,90,110`). */
export const PARTNERS_PATH = '/partners';

/** `WebsitePartnership._references_per_page` (`:14`). */
export const REFERENCES_PER_PAGE = 40;

/** The `_get_partners` default (`:36`). */
export const DEFAULT_REFERENCES_PER_PAGE = 20;

/** `pager(..., scope=7)` (`:85`). */
export const PAGER_SCOPE = 7;

/** The partner search order (`:88`). */
export const PARTNER_SEARCH_ORDER = 'complete_name ASC, id ASC';

/** The fields the list search looks in (`:69`). */
export const PARTNER_SEARCH_FIELDS = ['name', 'website_description'] as const;

/** The all-categories entry id (`:25`: `(0, "")`). */
export const ALL_CATEGORIES_GRADE_ID = 0;

/** One `grade_id` group from `_read_group` (`:20-21`): id, display name and `__count`. */
export interface GradeGroup {
  readonly id: number;
  readonly displayName: string;
  readonly count: number;
}

/** One entry of the `grades` list (`:23-33`), the `(id, label)` tuple flattened. */
export interface GradeFilter {
  readonly gradeId: number;
  readonly displayName: string;
  readonly count: number;
  readonly active: boolean;
}

/**
 * `_get_grades` (`:16-34`) after the group-by: the all-categories entry with the
 * summed count, then one entry per group in the order the caller grouped them.
 * `currentGradeId` is `grade.id`, or null for Odoo's `None`.
 */
export function gradeFilters(
  groups: readonly GradeGroup[],
  currentGradeId: number | null,
): GradeFilter[] {
  return [
    {
      gradeId: ALL_CATEGORIES_GRADE_ID,
      displayName: '',
      count: groups.reduce((total, group) => total + group.count, 0),
      active: currentGradeId === null,
    },
    ...groups.map((group) => ({
      gradeId: group.id,
      displayName: group.displayName,
      count: group.count,
      active: currentGradeId !== null && currentGradeId === group.id,
    })),
  ];
}

/**
 * The label the templates show for a grade entry (`views/website_partnership_templates.xml:55-56`):
 * the all-categories entry has no display name, so it uses the caller's label.
 */
export function gradeFilterLabel(filter: GradeFilter, allCategoriesLabel: string): string {
  return filter.gradeId === ALL_CATEGORIES_GRADE_ID ? allCategoriesLabel : filter.displayName;
}

/** `_get_base_partner_domain` inputs (`:43-58`). Settings are `is_view_active` results. */
export interface PartnerFilterInput {
  readonly search: string;
  readonly searchedFields: readonly string[];
  readonly isWebsiteRestrictedEditor: boolean;
  readonly searchSettingActive: boolean;
  readonly companiesOnlySettingActive: boolean;
}

/** The `ilike` OR group over the searched fields (`:52-55`). */
export interface PartnerSearchGroup {
  readonly term: string;
  readonly fields: readonly string[];
}

/**
 * `_get_base_partner_domain` (`:43-58`) as named conditions: the three always
 * applied leaves, the grade publication leaf for non-editors, the search OR
 * group and the companies-only leaf. Building the ORM domain is the caller.
 * An empty `fields` list is Odoo's `Domain.OR([])` (FALSE, matches nothing).
 */
export interface PartnerFilterPlan {
  readonly requireGrade: true;
  readonly requirePublished: true;
  readonly requireActiveGrade: true;
  readonly requirePublishedGrade: boolean;
  readonly search: PartnerSearchGroup | null;
  readonly companiesOnly: boolean;
}

export function basePartnerFilterPlan(input: PartnerFilterInput): PartnerFilterPlan {
  const searchApplied = input.searchSettingActive && Boolean(input.search);
  return {
    requireGrade: true,
    requirePublished: true,
    requireActiveGrade: true,
    requirePublishedGrade: !input.isWebsiteRestrictedEditor,
    search: searchApplied ? { term: input.search, fields: [...input.searchedFields] } : null,
    companiesOnly: input.companiesOnlySettingActive,
  };
}

/** The search window `_get_partners` passes to `search` (`:36-41`). */
export interface PartnerSearchWindow {
  readonly offset: number;
  readonly limit: number;
  readonly order: string;
}

export function partnerSearchWindow(
  pagerOffset: number,
  referencesPerPage: number = DEFAULT_REFERENCES_PER_PAGE,
  searchOrder = '',
): PartnerSearchWindow {
  return { offset: pagerOffset, limit: referencesPerPage, order: searchOrder };
}

/** The `website.pager` arguments of `_get_partners_values` (`:77-86`). */
export interface PartnersPagerInput {
  readonly gradeSlug?: string | null;
  readonly search?: string | null;
  readonly total: number;
  readonly page: number;
  readonly referencesPerPage?: number;
}

export interface PartnersPagerPlan {
  readonly url: string;
  readonly total: number;
  readonly page: number;
  readonly step: number;
  readonly scope: number;
  readonly urlArgs: Readonly<Record<string, string>>;
}

/**
 * The pager call (`:78-86`): the grade page URL, the search URL argument and
 * `scope=7`. `website.pager` itself (page clamping, offsets, page links) is the
 * website addon's behavior and stays with the caller.
 */
export function partnersPagerPlan(input: PartnersPagerInput): PartnersPagerPlan {
  return {
    url: input.gradeSlug ? `${PARTNERS_PATH}/grade/${input.gradeSlug}` : PARTNERS_PATH,
    total: input.total,
    page: input.page,
    step: input.referencesPerPage ?? DEFAULT_REFERENCES_PER_PAGE,
    scope: PAGER_SCOPE,
    urlArgs: input.search ? { search: input.search } : {},
  };
}

/** A grade as the keep URL sees it: a recordset (`slug`) or the template's int id. */
export type GradeRef = number | { readonly id: number; readonly slug: string } | null | undefined;

export interface KeepPartnersUrlInput {
  readonly grade?: GradeRef;
  readonly search?: string | null;
}

/** Python's `urllib.parse.quote_plus` for one value, as `urlencode` uses it. */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/**
 * The `QueryURL('/partners', ['grade'], grade=..., search=...)` result
 * (`:90-93` and `templates:52`): a truthy grade adds `/grade/<slug or id>`,
 * a truthy search adds `?search=...` with `urlencode` escaping. QueryURL's
 * other features (path prefixes, list values) are not used by this addon.
 */
export function keepPartnersUrl(input: KeepPartnersUrlInput = {}): string {
  let url = PARTNERS_PATH;
  const grade = input.grade;
  if (grade) {
    url += `/grade/${typeof grade === 'number' ? String(grade) : grade.slug}`;
  }
  if (input.search) {
    url += `?search=${quotePlus(input.search)}`;
  }
  return url;
}

/**
 * The partner card href (`templates:84,126`) exactly as `t-attf-href` renders
 * it: `?grade_id=<id>&` with a current grade (trailing `&`), a bare `?` without
 * one (`False` formats as the empty string in QWeb).
 */
export function partnerDetailUrl(
  partnerSlug: string,
  currentGradeId: number | null = null,
): string {
  const grade = currentGradeId ? `grade_id=${currentGradeId}&` : '';
  return `${PARTNERS_PATH}/${partnerSlug}?${grade}`;
}

/** The back link on the partner page (`templates:145`): `/partners` or `/partners/grade/<slug>`. */
export function backToPartnersUrl(currentGradeSlug?: string | null): string {
  return currentGradeSlug ? `${PARTNERS_PATH}/grade/${currentGradeSlug}` : PARTNERS_PATH;
}

/** The card fields the grade grouping reads (`templates:78-79`). */
export interface PartnerCard {
  readonly gradeId: number;
  readonly gradeName: string;
}

export interface PartnerGradeGroup<P extends PartnerCard> {
  readonly gradeId: number;
  readonly gradeName: string;
  readonly partners: readonly P[];
}

/**
 * The `partners.sorted(lambda p: p.grade_id.id)` loop with its grade header
 * (`templates:77-80`): partners sorted by grade id (stable) and grouped, each
 * group carrying the header's grade name.
 */
export function groupPartnersByGrade<P extends PartnerCard>(
  partners: readonly P[],
): PartnerGradeGroup<P>[] {
  const sorted = [...partners].sort((left, right) => left.gradeId - right.gradeId);
  const groups: { gradeId: number; gradeName: string; partners: P[] }[] = [];
  for (const partner of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.gradeId === partner.gradeId) {
      last.partners.push(partner);
    } else {
      groups.push({ gradeId: partner.gradeId, gradeName: partner.gradeName, partners: [partner] });
    }
  }
  return groups;
}

/** The `companies_only_setting` template's `partners.filtered('is_company')` (`templates:165-166`). */
export function companiesOnlyPartners<P extends { readonly isCompany: boolean }>(
  partners: readonly P[],
): P[] {
  return partners.filter((partner) => partner.isCompany);
}

/** Which empty block the list renders (`templates:69-76`). */
export type PartnersEmptyState = 'list' | 'expanding' | 'no-results';

export function partnersEmptyState(partnerCount: number, search: string): PartnersEmptyState {
  if (partnerCount > 0) return 'list';
  return search ? 'no-results' : 'expanding';
}

/**
 * The `grade_id` post parsing of `_get_partners_detail_values` (`:60-64`):
 * the walrus is skipped for a falsy value, otherwise `int(grade_id)`. Odoo
 * raises `ValueError` on a non-integer; the port returns null instead.
 */
export function requestedGradeId(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '' || value === 0) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null;
  if (!/^\s*[+-]?\d+\s*$/.test(value)) return null;
  return Number.parseInt(value, 10);
}
