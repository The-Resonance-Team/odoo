// Pure ports of the website_customer Google Map overrides.
// Source: odoo-old/addons/website_customer/controllers/main.py
//   _get_gmap_domains :18-33
// and static/src/website_builder/customer_filter_option.js:14 for the API-key
// flag. The GoogleMap controller, the request and the rendering stay out.

import type { Domain, DomainItem } from './domain';

/** The `dom` template key that routes the map filters to the customers page (:19). */
export const CUSTOMERS_GMAP_TEMPLATE = 'website_customer.customers';

export interface GmapFilterParams {
  /** `kw.get('dom', '')`. */
  readonly dom?: string | null;
  /** `kw.get('current_industry')`, a query-string value. */
  readonly currentIndustry?: string | null;
  /** `kw.get('current_country')`, a query-string value. */
  readonly currentCountry?: string | null;
}

/**
 * Python `int()` for a query-string value: surrounding whitespace, an
 * optional sign and decimal digits. Anything else raises like `int()` does.
 */
function odooInt(value: string): number {
  const text = value.trim();
  if (!/^[+-]?\d+$/.test(text)) {
    throw new RangeError(`invalid literal for int() with base 10: '${value}'`);
  }
  return Number.parseInt(text, 10);
}

/**
 * `_get_gmap_domains` (:18-33): for the customers template, partners assigned
 * to a customer, narrowed by the country then the industry id; '0' means no
 * filter. For any other template returns null: the caller keeps the parent
 * controller's domains.
 */
export function getGmapDomains(params: GmapFilterParams): Domain | null {
  if ((params.dom ?? '') !== CUSTOMERS_GMAP_TEMPLATE) {
    return null;
  }
  const domain: DomainItem[] = [['assigned_partner_id', '!=', false]];
  const country = params.currentCountry;
  if (country && country !== '0') {
    domain.push(['country_id', '=', odooInt(country)]);
  }
  const industry = params.currentIndustry;
  if (industry && industry !== '0') {
    domain.push(['industry_id', '=', odooInt(industry)]);
  }
  return domain;
}

/**
 * The API-key flag of the option component (customer_filter_option.js:14):
 * `!!(await google_maps.getGMapsAPIKey())`. The OWL component, the service
 * call and the registry stay out.
 */
export function hasGoogleMapsApiKey(apiKey: string | null | undefined): boolean {
  return !!apiKey;
}
