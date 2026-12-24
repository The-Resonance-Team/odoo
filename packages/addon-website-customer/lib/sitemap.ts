// Pure port of the website_customer sitemap generator.
// Source: odoo-old/addons/website_customer/controllers/main.py (pinned
// 67611077d3ee):
//   sitemap_industry :35-52
// sitemap_qs2dom, ir.http._slug, Industry.search and _read_group stay in the
// caller; the entries are the decision.

import type { Domain } from './domain';

/** One sitemap location. */
export interface SitemapEntry {
  readonly loc: string;
}

/**
 * The published-customer country domain the sitemap groups (:46). The caller
 * appends `sitemap_qs2dom(qs, '/customers/country')`.
 */
export const SITEMAP_COUNTRY_DOMAIN: Domain = [
  ['website_published', '=', true],
  ['assigned_partner_id', '!=', false],
  ['country_id', '!=', false],
];

export interface SitemapIndustryInput {
  /** The query string; absent means every entry. */
  readonly qs?: string | null;
  /** `Industry.search(sitemap_qs2dom(qs, '/customers/industry', Industry._rec_name))`, already slugged. */
  readonly industries: readonly string[];
  /** The country groups of `SITEMAP_COUNTRY_DOMAIN`, already slugged. */
  readonly countries: readonly string[];
}

/**
 * `sitemap_industry` (:35-52): the customers page, then one entry per matching
 * industry and country. The source `in` checks are Python substring tests, so
 * a query string is kept only when it appears inside the candidate location.
 */
export function sitemapIndustryEntries(input: SitemapIndustryInput): SitemapEntry[] {
  const qs = input.qs ?? '';
  const lower = qs.toLowerCase();
  const entries: SitemapEntry[] = [];
  if (!qs || '/customers'.includes(lower)) {
    entries.push({ loc: '/customers' });
  }
  for (const slug of input.industries) {
    const loc = `/customers/industry/${slug}`;
    if (!qs || loc.includes(lower)) {
      entries.push({ loc });
    }
  }
  for (const slug of input.countries) {
    const loc = `/customers/country/${slug}`;
    if (!qs || loc.includes(lower)) {
      entries.push({ loc });
    }
  }
  return entries;
}
