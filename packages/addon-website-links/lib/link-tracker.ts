// Pure ports of the website_links additions to link.tracker.
// Source: odoo-old/addons/website_links/models/link_tracker.py:11-25, with the
// base compute it overrides at
// odoo-old/addons/link_tracker/models/link_tracker.py:92-95.

import { getBaseUrl, type BaseUrlRecord, type CompanyRef, type WebsiteRef } from './base-url';
import { urlJoin } from './urls';

export interface ShortUrlHostInput {
  /** `env.website`, resolved from `website_id` in context. */
  readonly currentWebsite?: WebsiteRef | null;
  /** `env.company`. */
  readonly company: CompanyRef;
  /** The link.tracker record being computed. */
  readonly tracker: BaseUrlRecord;
  /** The `web.base.url` system parameter. */
  readonly webBaseUrl: string;
}

/**
 * `_compute_short_url_host` (website_links/models/link_tracker.py:19-25):
 *
 * - Without a current website Odoo calls `super()`
 *   (link_tracker/models/link_tracker.py:92-95), which sets
 *   `tracker.get_base_url() + '/r/'` by plain concatenation, not `urljoin`.
 * - With a current website the base URL is the current website's when it
 *   belongs to `env.company`, otherwise `env.company`'s; the host is then
 *   `urljoin(base_url, '/r/')`.
 *
 * `get_base_url` itself is the `website` addon extension ported in
 * base-url.ts. The recordset loop stays with the caller: call this once per
 * tracker.
 */
export function computeShortUrlHost(input: ShortUrlHostInput): string {
  const currentWebsite = input.currentWebsite ?? null;
  const env = { currentWebsite, webBaseUrl: input.webBaseUrl };

  if (!currentWebsite) {
    return `${getBaseUrl(input.tracker, env)}/r/`;
  }

  const company = input.company;
  const baseUrl =
    currentWebsite.companyId === company.id
      ? getBaseUrl({ model: 'website', domain: currentWebsite.domain, company }, env)
      : getBaseUrl({ model: 'res.company', website: company?.website ?? null }, env);

  return urlJoin(baseUrl, '/r/');
}

export interface UrlAction {
  readonly name: string;
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'new';
}

/**
 * `action_visit_page_statistics` (website_links/models/link_tracker.py:11-17):
 * an `ir.actions.act_url` opening the statistics page (`short_url +`)` in a new
 * window. `name` is Odoo's translatable source string; the caller renders it.
 */
export function visitPageStatisticsAction(shortUrl: string): UrlAction {
  return {
    name: 'Visit Webpage Statistics',
    type: 'ir.actions.act_url',
    url: `${shortUrl}+`,
    target: 'new',
  };
}
