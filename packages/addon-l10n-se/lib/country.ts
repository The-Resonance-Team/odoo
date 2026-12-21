/**
 * Country helpers of l10n_se.
 *
 * Both Odoo call sites read the COMPANY fiscal country, never the partner
 * country: res_company.py:16 checks account_fiscal_country_id.code == "SE",
 * and account_move.py:72 checks invoice.country_code == 'SE' where
 * country_code is related to company_id.account_fiscal_country_id.code
 * (account_move.py:338). Partner country is not part of either decision.
 */
export const SE_COUNTRY_CODE = 'SE';

/** True when a company fiscal country code is Sweden's 'SE'. */
export function isSeFiscalCountry(code: string | null | undefined): boolean {
  return code === SE_COUNTRY_CODE;
}
