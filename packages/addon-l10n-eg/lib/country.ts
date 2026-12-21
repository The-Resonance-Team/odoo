/**
 * Egypt's country identity as the l10n_eg template uses it.
 *
 * - The fiscal country of the EG chart is base.eg
 *   (models/template_eg.py:19).
 * - The journal onboarding only handles journals whose company country code
 *   is 'EG' (models/account_journal.py:23).
 */
export const EG_COUNTRY_CODE = 'EG';

/** Odoo xmlid of the Egypt country record (base.eg). */
export const EG_FISCAL_COUNTRY_XMLID = 'base.eg';

export function isEgyptCountryCode(countryCode: string | null | undefined): boolean {
  return countryCode === EG_COUNTRY_CODE;
}
