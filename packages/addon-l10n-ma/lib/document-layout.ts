/**
 * Company header text of l10n_ma models/base_document_layout.py:10-20.
 *
 * Odoo appends `Markup('<br> ICE: %s') % ice` to the company details when the
 * company's country is Morocco and the company partner has a MA_ICE additional
 * identifier. Markup `%` escapes a plain-string argument, so the ICE value is
 * HTML-escaped here the way markupsafe.escape does it (& < > ' ").
 */

export const MOROCCO_COUNTRY_CODE = 'MA';

/** Additional-identifier key of the Moroccan company identifier (ICE). */
export const ICE_IDENTIFIER = 'MA_ICE';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * `_default_company_details` (base_document_layout.py:10-18): the details are
 * returned unchanged unless the company country is MA and an ICE is set.
 */
export function companyDetailsWithIce(
  companyDetails: string,
  countryCode: string | null | undefined,
  ice: string | null | undefined,
): string {
  if (countryCode !== MOROCCO_COUNTRY_CODE || !ice) return companyDetails;
  return `${companyDetails}<br> ICE: ${escapeHtml(ice)}`;
}
