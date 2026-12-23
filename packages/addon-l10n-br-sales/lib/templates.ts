// Port of the pure view-name selection of Odoo 20's l10n_br_sales
// (odoo-old/addons/l10n_br_sales/models/sale_order.py:9-15): a company whose
// country is Brazil gets the Brazil portal and tax-totals templates, every
// other company keeps sale's own template.
//
// res.company.country_code is country_id.code (a char field, Odoo False when
// the company has no country); Odoo False is null here.

/** Brazil's ISO 3166-1 alpha-2 code, the value res.country.code stores. */
export const BRAZIL_COUNTRY_CODE = 'BR';

/** res.company.country_code: a country's alpha-2 code, or Odoo False as null. */
export type CompanyCountryCode = string | null | undefined;

// sale's defaults, the super() results at
// odoo-old/addons/sale/models/sale_order.py:2439-2446 and :2448-2454.
const SALE_PORTAL_CONTENT_VIEW = 'sale.sale_order_portal_content';
const SALE_TAX_TOTALS_VIEW = 'sale.document_tax_totals';

// l10n_br_sales' overrides, the templates declared at
// odoo-old/addons/l10n_br_sales/views/sale_portal_templates.xml:3 and
// odoo-old/addons/l10n_br_sales/report/report_invoice_templates.xml:3.
const BR_PORTAL_CONTENT_VIEW = 'l10n_br_sales.sale_order_portal_content_brazil';
const BR_TAX_TOTALS_VIEW = 'l10n_br_sales.document_tax_totals_brazil';

/** company_id.country_code == 'BR': an exact comparison, so 'br' is not Brazil. */
export function isBrazilCompany(countryCode: CompanyCountryCode): boolean {
  return countryCode === BRAZIL_COUNTRY_CODE;
}

/**
 * _get_name_portal_content_view
 * (odoo-old/addons/l10n_br_sales/models/sale_order.py:9-11): the Brazil portal
 * content template for a Brazilian company, sale's template otherwise. The
 * recordset ensure_one is the caller's.
 */
export function portalContentViewName(countryCode: CompanyCountryCode): string {
  return isBrazilCompany(countryCode) ? BR_PORTAL_CONTENT_VIEW : SALE_PORTAL_CONTENT_VIEW;
}

/**
 * _get_name_tax_totals_view
 * (odoo-old/addons/l10n_br_sales/models/sale_order.py:13-15): the Brazil tax
 * totals template for a Brazilian company, sale's template otherwise. The
 * recordset ensure_one is the caller's.
 */
export function taxTotalsViewName(countryCode: CompanyCountryCode): string {
  return isBrazilCompany(countryCode) ? BR_TAX_TOTALS_VIEW : SALE_TAX_TOTALS_VIEW;
}
