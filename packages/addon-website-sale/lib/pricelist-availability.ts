// `product.pricelist` website availability and the website pricelist selection.
// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_pricelist.py:28-129
// odoo-old/addons/website_sale/models/website.py:566-692

import type { OdooDomainTerm } from './odoo-domain';

/** The website values the pricelist decisions read. */
export interface WebsiteRef {
  readonly id: number;
  readonly companyId: number;
}

/** One `product.pricelist` row, with its country groups resolved. */
export interface PricelistFacts {
  readonly id: number;
  readonly name: string;
  readonly sequence: number;
  readonly active: boolean;
  readonly companyId?: number | false | null;
  readonly websiteId?: number | false | null;
  readonly selectable: boolean;
  readonly code?: string | false | null;
  /** country_group_ids. */
  readonly countryGroupIds?: readonly number[];
  /** Codes of the countries in country_group_ids. */
  readonly countryCodes?: readonly string[];
}

/**
 * `_is_available_on_website` (product_pricelist.py:82-103): a website-specific
 * active pricelist, or a generic one that is selectable or has an access code;
 * the company must be the website's when set.
 */
export function isPricelistAvailableOnWebsite(
  pricelist: PricelistFacts,
  website: WebsiteRef,
): boolean {
  if (pricelist.companyId && pricelist.companyId !== website.companyId) return false;
  const websiteId = pricelist.websiteId ?? false;
  return (
    (pricelist.active && websiteId === website.id) ||
    (!websiteId && (pricelist.selectable || Boolean(pricelist.code)))
  );
}

/** `_is_available_in_country` (product_pricelist.py:105-109). */
export function isPricelistAvailableInCountry(
  pricelist: PricelistFacts,
  countryCode?: string | false | null,
): boolean {
  if (!countryCode || !(pricelist.countryGroupIds?.length ?? 0)) return true;
  return (pricelist.countryCodes ?? []).includes(countryCode);
}

/**
 * `_get_website_pricelists_domain` (product_pricelist.py:111-129): the domain
 * mirror of `_is_available_on_website`.
 */
export function getWebsitePricelistsDomain(website: WebsiteRef): OdooDomainTerm[] {
  return [
    ['active', '=', true],
    ['company_id', 'in', [false, website.companyId]],
    '|',
    ['website_id', '=', website.id],
    '&',
    ['website_id', '=', false],
    '|',
    ['selectable', '=', true],
    ['code', '!=', false],
  ];
}

/**
 * `_default_website` (product_pricelist.py:28-35): the first website of the
 * effective company (the context default company wins when set).
 */
export function getDefaultWebsiteId(
  companyId: number,
  defaultCompanyId: number | false | null | undefined,
  websites: readonly WebsiteRef[],
): number | undefined {
  const effectiveCompanyId = defaultCompanyId || companyId;
  return websites.find((website) => website.companyId === effectiveCompanyId)?.id;
}

/** One `res.country.group` row with its countries and pricelists. */
export interface CountryGroupFacts {
  readonly countryCodes: readonly string[];
  readonly pricelistIds: readonly number[];
}

export interface PricelistSelectionInput {
  readonly website: WebsiteRef;
  readonly pricelists: readonly PricelistFacts[];
  readonly countryGroups: readonly CountryGroupFacts[];
  readonly countryCode?: string | false | null;
  readonly showVisible: boolean;
  readonly currentPricelistId?: number | null;
  readonly websitePricelistIds: readonly number[];
  readonly partnerPricelistId?: number | false | null;
  readonly isPublicUser: boolean;
}

/**
 * `_get_pl_partner_order` (website.py:566-635): country-group pricelists first,
 * then the website's own list, then the logged-in partner's pricelist, sorted
 * by the `product.pricelist` order (sequence, id, name) and returned as ids.
 */
export function selectWebsitePricelistIds(input: PricelistSelectionInput): number[] {
  const byId = new Map(input.pricelists.map((pricelist) => [pricelist.id, pricelist]));
  const check = (pricelist: PricelistFacts): boolean =>
    input.showVisible ? pricelist.selectable || pricelist.id === input.currentPricelistId : true;
  const available = (ids: readonly number[]): PricelistFacts[] =>
    ids
      .map((id) => byId.get(id))
      .filter((pricelist): pricelist is PricelistFacts => Boolean(pricelist))
      .filter(
        (pricelist) => isPricelistAvailableOnWebsite(pricelist, input.website) && check(pricelist),
      );

  let selected: PricelistFacts[] = [];
  if (input.countryCode) {
    const countryPricelistIds = [
      ...new Set(
        input.countryGroups
          .filter((group) => group.countryCodes.includes(input.countryCode as string))
          .flatMap((group) => group.pricelistIds),
      ),
    ];
    selected = available(countryPricelistIds);
  }

  if (selected.length === 0) {
    selected = input.websitePricelistIds
      .map((id) => byId.get(id))
      .filter((pricelist): pricelist is PricelistFacts => Boolean(pricelist))
      .filter(
        (pricelist) =>
          check(pricelist) && !(input.countryCode && (pricelist.countryGroupIds?.length ?? 0) > 0),
      );
  }

  if (input.partnerPricelistId && !input.isPublicUser) {
    const partnerPricelist = byId.get(input.partnerPricelistId);
    if (
      partnerPricelist &&
      isPricelistAvailableOnWebsite(partnerPricelist, input.website) &&
      check(partnerPricelist) &&
      isPricelistAvailableInCountry(partnerPricelist, input.countryCode)
    ) {
      selected.push(partnerPricelist);
    }
  }

  const unique = [...new Map(selected.map((pricelist) => [pricelist.id, pricelist])).values()];
  return unique
    .sort((a, b) => a.sequence - b.sequence || a.id - b.id || a.name.localeCompare(b.name))
    .map((pricelist) => pricelist.id);
}
