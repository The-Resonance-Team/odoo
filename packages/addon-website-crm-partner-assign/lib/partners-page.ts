// Pure ports of the /partners page of WebsiteCrmPartnerAssign.
// Source: odoo-old/addons/website_crm_partner_assign/controllers/main.py
//   _references_per_page        :180
//   _get_gmap_domains           :182-198
//   sitemap_partners           :200-221
//   _get_partners_detail_values :223-227
//   _get_partners_values       :229-332
// Requests, searches, rendering and QueryURL stay in the caller: these
// functions build domains and decide the values the page receives.

import type { Domain, DomainExpression, DomainLeaf } from './domain';

/** `_references_per_page` (main.py:180). */
export const PARTNERS_REFERENCES_PER_PAGE = 40;

/** `searched_fields` passed to `_get_base_partner_domain` (main.py:240). */
export const PARTNER_SEARCH_FIELDS = Object.freeze([
  'name',
  'website_description',
  'street',
  'street2',
  'city',
  'zip',
  'state_id',
  'country_id',
] as const);

/** The partner order of the page (main.py:306). */
export const PARTNERS_SEARCH_ORDER =
  'grade_sequence ASC, implemented_partner_count DESC, complete_name ASC, id ASC';

/** Base partner domain of the sitemap (main.py:205-210). */
export const PARTNER_SITEMAP_BASE_DOMAIN = [
  ['grade_id', '!=', false],
  ['website_published', '=', true],
  ['grade_id.website_published', '=', true],
  ['grade_id.active', '=', true],
] as const satisfies Domain;

export interface GmapDomainsInput {
  readonly dom: string | null;
  readonly currentGradeId: bigint | null;
  readonly currentCountryId: bigint | null;
  readonly isRestrictedEditor: boolean;
  /** `super()._get_gmap_domains(**kw)`. */
  readonly parentDomain: Domain;
}

/**
 * `_get_gmap_domains` (main.py:182-198): only the partners page is handled;
 * published grades are hidden from non-editors, and the current country then
 * grade narrow the domain.
 */
export function computeGmapDomains(input: GmapDomainsInput): Domain {
  if (input.dom !== 'website_crm_partner_assign.partners') {
    return input.parentDomain;
  }
  const domain: DomainLeaf[] = [
    ['grade_id', '!=', false],
    ['is_company', '=', true],
  ];
  if (!input.isRestrictedEditor) {
    domain.push(['grade_id.website_published', '=', true]);
  }
  if (input.currentCountryId) {
    domain.push(['country_id', '=', input.currentCountryId]);
  }
  if (input.currentGradeId) {
    domain.push(['grade_id', '=', input.currentGradeId]);
  }
  return domain;
}

export interface PartnerSitemapInput {
  readonly qs: string;
  /** `slug(grade)` for every grade of the base domain group. */
  readonly gradeSlugs: readonly string[];
  /** `slug(country)` for every country of the base domain group. */
  readonly countrySlugs: readonly string[];
}

export interface SitemapLocation {
  readonly loc: string;
}

/**
 * `sitemap_partners` (main.py:200-221): /partners plus one entry per grade
 * and country. Odoo compares with `in` (substring), not equality, and the
 * read_group results are caller inputs.
 */
export function buildPartnerSitemapLocations(input: PartnerSitemapInput): SitemapLocation[] {
  const locations: SitemapLocation[] = [];
  const qs = input.qs;
  if (!qs || '/partners'.includes(qs.toLowerCase())) {
    locations.push({ loc: '/partners' });
  }
  for (const slug of input.gradeSlugs) {
    const loc = `/partners/grade/${slug}`;
    if (!qs || loc.includes(qs.toLowerCase())) {
      locations.push({ loc });
    }
  }
  for (const slug of input.countrySlugs) {
    const loc = `/partners/country/${slug}`;
    if (!qs || loc.includes(qs.toLowerCase())) {
      locations.push({ loc });
    }
  }
  return locations;
}

/**
 * `_get_partners_detail_values` (main.py:223-227): a country id in the post
 * data overrides `current_country`; `exists()` is the caller's.
 */
export function computePartnersDetailValues<T extends object>(
  post: Readonly<Record<string, string>>,
  values: T,
): T & { currentCountryId?: bigint } {
  const countryId = post.country_id;
  if (!countryId) {
    return { ...values };
  }
  return { ...values, currentCountryId: BigInt(countryId) };
}

/**
 * `current_industry` (main.py:234-236): the unslugged industry id when it is
 * a known industry, otherwise null (False in Odoo).
 */
export function resolveCurrentIndustry(
  industryId: bigint | null,
  industryIds: readonly bigint[],
): bigint | null {
  if (industryId === null) {
    return null;
  }
  return industryIds.includes(industryId) ? industryId : null;
}

export interface CountryGroup {
  readonly countryId: bigint;
  readonly count: number;
  readonly displayName: string;
}

export interface CountryFallbackInput {
  readonly countryId: bigint | null;
  readonly countryGroups: readonly CountryGroup[];
}

export interface CountryFallbackResult {
  readonly countryId: bigint | null;
  readonly fallbackAllCountries: boolean;
}

/**
 * The country fallback of `_get_partners_values` (main.py:242-257): a
 * request country without any grouped partner falls back to all countries.
 */
export function computeCountryFallback(input: CountryFallbackInput): CountryFallbackResult {
  const fallbackAllCountries =
    input.countryId !== null &&
    !input.countryGroups.some((group) => group.countryId === input.countryId);
  return {
    countryId: fallbackAllCountries ? null : input.countryId,
    fallbackAllCountries,
  };
}

export interface PartnerCountryOption {
  readonly count: number;
  /** Odoo's `(id, name)` pair; `(0, 'All Countries')` for the first option. */
  readonly countryId: readonly [bigint, string];
  /** Odoo's `country and ...` yields null when no country is selected. */
  readonly active: boolean | null;
}

/**
 * The `countries` list of `_get_partners_values` (main.py:264-274): the total
 * then one entry per grouped country.
 */
export function buildPartnerCountryOptions(input: {
  readonly countryGroups: readonly CountryGroup[];
  readonly currentCountryId: bigint | null;
}): PartnerCountryOption[] {
  const total = input.countryGroups.reduce((sum, group) => sum + group.count, 0);
  const options: PartnerCountryOption[] = [
    {
      count: total,
      countryId: [0n, 'All Countries'],
      active: input.currentCountryId === null,
    },
  ];
  for (const group of input.countryGroups) {
    options.push({
      count: group.count,
      countryId: [group.countryId, group.displayName],
      active: input.currentCountryId === null ? null : input.currentCountryId === group.countryId,
    });
  }
  return options;
}

/** Country grouping domain (main.py:245-251): base, grade, then a set country. */
export function buildCountryGroupsDomain(input: {
  readonly baseDomain: Domain;
  readonly gradeId: bigint | null;
}): Domain {
  const domain: DomainExpression[] = [...input.baseDomain];
  if (input.gradeId) {
    domain.push(['grade_id', '=', input.gradeId]);
  }
  domain.push(['country_id', '!=', false]);
  return domain;
}

/** The grade domain handed to `_get_grades` (main.py:259-262). */
export function buildGradesDomain(baseDomain: Domain, countryId: bigint | null): Domain {
  return countryId ? [...baseDomain, ['country_id', '=', countryId]] : [...baseDomain];
}
