// PST/QST identifier display decisions from the l10n_ca views.
//
// Source: addons/l10n_ca/views/report_template.xml (company external layout),
// addons/l10n_ca/views/report_invoice.xml (invoice document) and the
// `invisible` expressions of res_partner_view.xml, res_company_view.xml and
// res_config_settings_views.xml. These are view expressions, so the functions
// return the decision, never markup.

export type CaPstLabel = 'PST' | 'QST';

/**
 * The label chosen by report_template.xml:4-6 and report_invoice.xml:4-6:
 * QST when the identifier contains `TQ` (case-insensitive), PST otherwise.
 * Empty or missing identifiers return null (the templates render nothing).
 */
export function pstLabel(pst: string | null | undefined): CaPstLabel | null {
  if (!pst) return null;
  return pst.toUpperCase().includes('TQ') ? 'QST' : 'PST';
}

/** report_invoice.xml:3-20 renders whenever the customer has a PST number. */
export function showPstOnInvoice(pst: string | null | undefined): boolean {
  return Boolean(pst);
}

/**
 * report_template.xml:4 and :21 render the company PST only for a Canadian
 * fiscal country with a non-empty number.
 */
export function showPstInExternalLayout(
  fiscalCountryCode: string | null | undefined,
  pst: string | null | undefined,
): boolean {
  return fiscalCountryCode === 'CA' && Boolean(pst);
}

/** res_partner_view.xml:10 hides the field unless 'CA' is in fiscal_country_codes. */
export function showPstPartnerField(fiscalCountryCodes: readonly string[]): boolean {
  return fiscalCountryCodes.includes('CA');
}

/** res_company_view.xml:10 and res_config_settings_views.xml:13,22 hide the field unless country_code is CA. */
export function showPstCompanyField(countryCode: string | null | undefined): boolean {
  return countryCode === 'CA';
}
