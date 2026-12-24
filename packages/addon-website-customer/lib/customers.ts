// Pure ports of the website_customer customers controller.
// Source: odoo-old/addons/website_customer/controllers/main.py (pinned
// 67611077d3ee):
//   _references_per_page :16
//   customers            :64-162
//   customers_detail     :166-177
// The ORM searches, _read_group, the website pager, request and rendering stay
// in the caller; docs/diff/website_customer.md maps every decision.

import type { Domain, DomainItem } from './domain';

/** `_references_per_page` (:16): customers per page. */
export const REFERENCES_PER_PAGE = 20;

/** `scope=7` of the website pager call (:137). */
export const CUSTOMERS_PAGER_SCOPE = 7;

/** The published-tag search order (:143). */
export const CUSTOMER_TAG_ORDER = 'classname, name ASC';

export interface CustomerSearchParams {
  /** `post.get('search')`; empty or absent means no free-text filter. */
  readonly search?: string | null;
  /** `post.get('tag_id')` after `ir.http._unslug(...)[1] or 0`; 0 means no tag. */
  readonly tagId?: number | null;
}

/**
 * The `customers` domain before the industry/country narrowing (:69-81):
 * published partners assigned to a customer, then the free-text search over
 * name, website description and industry name, then the tag.
 */
export function buildCustomerDomain(params: CustomerSearchParams = {}): Domain {
  const domain: DomainItem[] = [
    ['website_published', '=', true],
    ['assigned_partner_id', '!=', false],
  ];
  if (params.search) {
    domain.push(
      '|',
      '|',
      ['name', 'ilike', params.search],
      ['website_description', 'ilike', params.search],
      ['industry_id.name', 'ilike', params.search],
    );
  }
  if (params.tagId) {
    domain.push(['website_tag_ids', 'in', params.tagId]);
  }
  return domain;
}

/**
 * The published-tag search (:143): published tags attached to the displayed
 * partners. The caller applies `CUSTOMER_TAG_ORDER`.
 */
export function customerTagDomain(partnerIds: readonly number[]): Domain {
  return [
    ['website_published', '=', true],
    ['partner_ids', 'in', [...partnerIds]],
  ];
}

/** The pager base URL (:130-134): `/customers` plus the selected industry and country. */
export function customersUrl(industryId?: number | null, countryId?: number | null): string {
  let url = '/customers';
  if (industryId) {
    url += `/industry/${industryId}`;
  }
  if (countryId) {
    url += `/country/${countryId}`;
  }
  return url;
}

export interface CustomerPageStateInput {
  readonly countryId?: number | null;
  readonly industryId?: number | null;
  /** `tag_id` after unslug, `or 0`. */
  readonly tagId?: number | null;
  /** Whether the partner search returned anything. */
  readonly hasPartners: boolean;
}

/** The selection values the `website_customer.index` template renders (:144-161). */
export interface CustomerPageState {
  /** `current_country_id` (:148): the country id only when partners were found. */
  readonly currentCountryId: number;
  /** `current_country` (:149): the country is kept only when partners were found. */
  readonly currentCountryShown: boolean;
  /** `current_industry_id` (:151). */
  readonly currentIndustryId: number;
  /** `current_industry` (:152). */
  readonly currentIndustryShown: boolean;
  /** `tag` (:144): the browsed tag id, or null for Odoo False. */
  readonly selectedTagId: number | null;
}

export function customerPageState(input: CustomerPageStateInput): CustomerPageState {
  const countryId = input.countryId ?? null;
  const industryId = input.industryId ?? null;
  const hasCountry = countryId !== null && input.hasPartners;
  return {
    currentCountryId: hasCountry ? countryId : 0,
    currentCountryShown: hasCountry,
    currentIndustryId: industryId ?? 0,
    currentIndustryShown: industryId !== null,
    selectedTagId: input.tagId ? input.tagId : null,
  };
}

export interface CustomerDetailInput {
  /** `ir.http._unslug(partner_id)[1]`; null when the slug holds no id. */
  readonly partnerId: number | null;
  /** `partner.exists()`. */
  readonly partnerExists: boolean;
  /** `partner.website_published`. */
  readonly websitePublished: boolean;
  /** The requested slug. */
  readonly currentSlug: string;
  /** `ir.http._slug(partner)`. */
  readonly canonicalSlug: string;
}

export type CustomerDetailPlan =
  | { readonly kind: 'notFound' }
  | { readonly kind: 'redirect'; readonly location: string }
  | { readonly kind: 'render' };

/**
 * `customers_detail` (:166-177): an unknown or unpublished partner is a 404,
 * a stale slug redirects to the canonical one, otherwise the details page
 * renders.
 */
export function planCustomerDetail(input: CustomerDetailInput): CustomerDetailPlan {
  if (!input.partnerId || !input.partnerExists || !input.websitePublished) {
    return { kind: 'notFound' };
  }
  if (input.canonicalSlug !== input.currentSlug) {
    return { kind: 'redirect', location: `/customers/${input.canonicalSlug}` };
  }
  return { kind: 'render' };
}
