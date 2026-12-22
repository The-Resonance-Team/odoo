/**
 * Invoice report chosen for a Zambian company.
 *
 * l10n_zm_account AccountMove._get_name_invoice_report
 * (models/account_move.py:8-11): when the company's fiscal country code is
 * 'ZM', the ZM invoice document template is used; otherwise super() decides.
 * This function returns null for "delegate to super" (another localization or
 * the generic account report), since super's value depends on the caller.
 */
export const ZM_INVOICE_REPORT = 'l10n_zm_account.report_invoice_document';

export function zmInvoiceReportName(
  companyFiscalCountryCode: string | null | undefined,
): string | null {
  return companyFiscalCountryCode === 'ZM' ? ZM_INVOICE_REPORT : null;
}
