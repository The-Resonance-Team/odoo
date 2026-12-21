/**
 * Invoice report decisions of l10n_ae/models/account_move.py (28 lines).
 */

/** The AE invoice QWeb report (account_move.py:11). */
export const AE_INVOICE_REPORT = 'l10n_ae.l10n_ae_report_invoice_document';

/**
 * _get_name_invoice_report (l10n_ae/models/account_move.py:7-12): an AE
 * company prints the AE report; every other company keeps account's default
 * 'account.report_invoice_document' (addons/account/models/account_move.py:
 * 8303-8307).
 */
export function invoiceReportName(countryCode: string | null | undefined): string {
  return countryCode === 'AE' ? AE_INVOICE_REPORT : 'account.report_invoice_document';
}

/**
 * _l10n_ae_is_simplified (account_move.py:25-28): the invoice is B2C when the
 * commercial partner is not a company.
 */
export function isSimplifiedInvoice(commercialPartnerIsCompany: boolean): boolean {
  return !commercialPartnerIsCompany;
}

/**
 * _l10n_gcc_get_invoice_title (account_move.py:14-23), EXTENDS
 * l10n_gcc_invoice/models/account_move.py. null means super(): the
 * l10n_gcc_invoice implementation returns False (no title). For AE it is
 * 'Simplified Tax Invoice' when the invoice is B2C and 'Tax Invoice'
 * otherwise. The env._() translation is not ported: the English msgid is
 * returned.
 */
export function gccInvoiceTitle(args: {
  readonly countryCode: string | null | undefined;
  readonly simplified: boolean;
}): string | null {
  if (args.countryCode !== 'AE') return null;
  return args.simplified ? 'Simplified Tax Invoice' : 'Tax Invoice';
}
