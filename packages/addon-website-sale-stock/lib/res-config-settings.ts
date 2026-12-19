// Pure port of the website_sale_stock res.config.settings domain.
// Source: odoo-old/addons/website_sale_stock/models/res_config_settings.py
// (pinned 67611077d3ee):9-14.

import type { DomainTerm } from './domain';

/**
 * website_warehouse_id domain (res_config_settings.py:9-14): a warehouse is
 * selectable when it belongs to one of the user's companies or to the
 * website's company. The ids are concatenated like Odoo's list addition, so
 * duplicates are kept.
 */
export function getWebsiteWarehouseDomain(
  companyIds: readonly bigint[],
  websiteCompanyIds: readonly bigint[],
): readonly DomainTerm[] {
  return [['company_id', 'in', [...companyIds, ...websiteCompanyIds]]];
}
