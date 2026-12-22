/**
 * Company-details (BRN) behavior of l10n_mu_account
 * models/base_document_layout.py:10-17.
 *
 * Odoo:
 *
 *   @api.model
 *   def _default_company_details(self):
 *       company_details = super()._default_company_details()
 *       company = self.env.company
 *       if company.country_code == 'MU':
 *           brn = company.partner_id._get_additional_identifier('MU_BRN')
 *           if brn:
 *               return company_details + Markup('<br/> %s') % brn
 *       return company_details
 *
 * _get_additional_identifier is a JSON lookup on the partner's
 * additional_identifiers (odoo/addons/base/models/res_partner.py:1700-1705).
 * The base company_details value is the partner contact address formatted by
 * nl2br_enclose (addons/web/models/base_document_layout.py:34-37); address
 * formatting is out of scope, so the caller passes it in.
 *
 * Markup('<br/> %s') % brn interpolates through markupsafe, which HTML-escapes
 * the BRN: & < > ' " become &amp; &lt; &gt; &#39; &#34;. The result is a plain
 * string here (Markup is a str subclass).
 */

/** Lookup of one entry of the partner's additional_identifiers JSON. */
export function additionalIdentifier(
  identifiers: Readonly<Record<string, string>> | null | undefined,
  identifierType: string,
): string | null {
  return identifiers?.[identifierType] ?? null;
}

/** markupsafe.escape for the five characters it escapes. */
function escapeMarkup(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * Appends the Mauritius Business Registration Number to the company details
 * when the company country is MU and the partner has an MU_BRN identifier;
 * otherwise returns the details unchanged. `companyDetails` is the base
 * _default_company_details value (a Markup string in Odoo).
 */
export function companyDetailsWithBrn(
  companyDetails: string,
  countryCode: string | null | undefined,
  identifiers: Readonly<Record<string, string>> | null | undefined,
): string {
  if (countryCode !== 'MU') return companyDetails;
  const brn = additionalIdentifier(identifiers, 'MU_BRN');
  if (!brn) return companyDetails;
  return companyDetails + '<br/> ' + escapeMarkup(brn);
}
