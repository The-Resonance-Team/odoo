// Pure ports of the /partners page domain refinements and pager values.
// Source: odoo-old/addons/website_crm_partner_assign/controllers/main.py
//   _get_partners_values :276-312 (domain refinements, URL, args, pager)
// QueryURL, the pager object and the searches stay in the caller.

import type { Domain, DomainExpression } from './domain';

export interface PartnersDomainInput {
  readonly baseDomain: Domain;
  readonly categoriesSettingActive: boolean;
  readonly gradeId: bigint | null;
  readonly countriesSettingActive: boolean;
  readonly countryId: bigint | null;
  readonly industriesSettingActive: boolean;
  readonly industryId: bigint | null;
}

/**
 * The domain refinements of `_get_partners_values` (main.py:276-282): each
 * condition is appended only when its website view is active and its value is
 * set, which is Odoo's `Domain.AND([domain, Domain(...)])`.
 */
export function computePartnersDomain(input: PartnersDomainInput): Domain {
  const domain: DomainExpression[] = [...input.baseDomain];
  if (input.categoriesSettingActive && input.gradeId) {
    domain.push(['grade_id', '=', input.gradeId]);
  }
  if (input.countriesSettingActive && input.countryId) {
    domain.push(['country_id', '=', input.countryId]);
  }
  if (input.industriesSettingActive && input.industryId) {
    domain.push(['implemented_partner_ids.industry_id', 'in', input.industryId]);
  }
  return domain;
}

/** The pager URL (main.py:285-290). */
export function buildPartnersUrl(input: {
  readonly gradeSlug: string | null;
  readonly countrySlug: string | null;
}): string {
  let url = '/partners';
  if (input.gradeSlug) {
    url += `/grade/${input.gradeSlug}`;
  }
  if (input.countrySlug) {
    url += `/country/${input.countrySlug}`;
  }
  return url;
}

/** The pager url_args (main.py:292-298), in Odoo's insertion order. */
export function buildPartnersUrlArgs(input: {
  readonly search: string;
  readonly countryAll: boolean;
  readonly industrySlug: string | null;
}): Record<string, string | true> {
  const urlArgs: Record<string, string | true> = {};
  if (input.search) {
    urlArgs.search = input.search;
  }
  if (input.countryAll) {
    urlArgs.country_all = true;
  }
  if (input.industrySlug) {
    urlArgs.industry = input.industrySlug;
  }
  return urlArgs;
}

export interface KeepPartnersUrl {
  readonly url: '/partners';
  /** Keys QueryURL keeps from the current request. */
  readonly keep: readonly string[];
  readonly values: Readonly<Record<string, unknown>>;
}

export const KEEP_PARTNERS_POST_KEYS = Object.freeze([
  'search',
  'country_all',
  'industry',
] as const);

/**
 * The QueryURL data of `keep_partners_url` (main.py:308-312): grade and
 * country plus the post keys that are kept.
 */
export function buildKeepPartnersUrl(input: {
  readonly post: Readonly<Record<string, unknown>>;
  readonly gradeSlug: string | null;
  readonly countrySlug: string | null;
}): KeepPartnersUrl {
  const values: Record<string, unknown> = {
    grade: input.gradeSlug,
    country: input.countrySlug,
  };
  for (const key of KEEP_PARTNERS_POST_KEYS) {
    if (key in input.post) {
      values[key] = input.post[key];
    }
  }
  return { url: '/partners', keep: ['grade', 'country'], values };
}

export interface PartnersPager {
  readonly url: string;
  readonly total: number;
  readonly page: number;
  readonly step: number;
  readonly scope: 7;
  readonly urlArgs: Readonly<Record<string, unknown>>;
}

/** The pager arguments of `_get_partners_values` (main.py:300-303). */
export function buildPartnersPager(input: {
  readonly url: string;
  readonly total: number;
  readonly page: number;
  readonly referencesPerPage: number;
  readonly urlArgs: Readonly<Record<string, unknown>>;
}): PartnersPager {
  return {
    url: input.url,
    total: input.total,
    page: input.page,
    step: input.referencesPerPage,
    scope: 7,
    urlArgs: input.urlArgs,
  };
}
