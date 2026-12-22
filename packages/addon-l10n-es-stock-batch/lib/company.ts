// Pure port of the stock.picking.batch country_code related field.
// Source: odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py
// (pinned 67611077d3ee), line 10. The same field exists on stock.picking:
// odoo-old/addons/l10n_es_stock/models/stock_picking.py:10.

/** The fiscal country the related field reads: res.country.code. */
export interface FiscalCountryRef {
  readonly code: string | null;
}

/** The company the related field reads: res.company. */
export interface CompanyFiscalCountryRef {
  readonly accountFiscalCountry: FiscalCountryRef | null;
}

/**
 * `country_code` (:10) is `related='company_id.account_fiscal_country_id.code'`:
 * the company's fiscal country code, or null (Odoo False) when the company,
 * the fiscal country or the code is unset. `account_fiscal_country_id` is a
 * stored computed many2one on res.company
 * (odoo-old/addons/account/models/company.py:211-217); its own computation is
 * the caller's.
 */
export function computeCountryCode(company: CompanyFiscalCountryRef | null): string | null {
  return company?.accountFiscalCountry?.code ?? null;
}
