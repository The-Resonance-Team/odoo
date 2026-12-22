/**
 * Invoice report selection of l10n_mu_account models/account_move.py:7-12.
 *
 * Odoo:
 *
 *   def _get_name_invoice_report(self):
 *       # EXTENDS account
 *       self.ensure_one()
 *       if self.company_id.account_fiscal_country_id.code == 'MU':
 *           return 'l10n_mu_account.report_invoice_document'
 *       return super()._get_name_invoice_report()
 *
 * The base implementation returns 'account.report_invoice_document'
 * (addons/account/models/account_move.py:8303-8307). The pure decision keeps
 * only the fiscal-country test: the company record, ensure_one and the QWeb
 * rendering that consumes the name are out of scope.
 */

/** The base report the override falls back to. */
export const ACCOUNT_INVOICE_REPORT = 'account.report_invoice_document';

/** The Mauritius VAT invoice document template. */
export const MU_INVOICE_REPORT = 'l10n_mu_account.report_invoice_document';

/**
 * The report name for a company whose fiscal country code is
 * `fiscalCountryCode`: the Mauritius template for MU, the account default
 * otherwise (including an unset country).
 */
export function invoiceReportName(fiscalCountryCode: string | null | undefined): string {
  return fiscalCountryCode === 'MU' ? MU_INVOICE_REPORT : ACCOUNT_INVOICE_REPORT;
}
