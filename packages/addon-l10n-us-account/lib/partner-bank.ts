/**
 * res.partner.bank extension of l10n_us_account
 * (models/res_partner_bank.py:4-16): the intermediary SWIFT field is shown only
 * when the company fiscal country is the US.
 */

/** _compute_show_intermediary_bank_bic (res_partner_bank.py:13-16). */
export function showIntermediaryBankBic(
  companyFiscalCountryCode: string | null | undefined,
): boolean {
  return companyFiscalCountryCode === 'US';
}
