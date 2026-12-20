/**
 * ABA account-number detection of l10n_au res.partner.bank.
 *
 * Source: l10n_au/models/res_partner_bank.py:12-17 (OVERRIDE base
 * res.partner.bank.retrieve_account_type, odoo/addons/base/models/
 * res_partner_bank.py:158-161, which always returns 'bank').
 *
 * Odoo's regex is `^(?=.*[1-9])[ \-\d]{0,9}$`: at most 9 characters of
 * spaces, hyphens and digits, with at least one non-zero digit (so the empty
 * string and all zeros do not match). It runs only when the super result is
 * 'bank'; an IBAN or another type is returned unchanged.
 *
 * Python's \d also matches non-ASCII digits; this port matches ASCII 0-9
 * only, so a number of non-ASCII digits is 'bank' here and may be 'aba' in
 * Odoo. The regex has no 'u' flag, so it behaves the same in every JS engine.
 */
const AU_ABA_ACCOUNT_NUMBER = /^(?=.*[1-9])[ \-\d]{0,9}$/;

/**
 * `retrieve_account_type` for an AU company: the super result, replaced by
 * 'aba' when it is 'bank' and the number looks like an ABA account number.
 */
export function retrieveAuAccountType(
  accountNumber: string | null | undefined,
  baseType = 'bank',
): string {
  if (baseType === 'bank' && AU_ABA_ACCOUNT_NUMBER.test(accountNumber ?? '')) {
    return 'aba';
  }
  return baseType;
}
