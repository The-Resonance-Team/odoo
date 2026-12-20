/**
 * Invoice report selection of l10n_au account.move.
 *
 * Source: l10n_au/models/account_move.py:8-12 (OVERRIDE
 * account.move._get_name_invoice_report).
 */

/** The QWeb report the AU localization uses for invoices. */
export const AU_INVOICE_REPORT = 'l10n_au.report_invoice_document';

/**
 * The report name for a move: the AU invoice document when the company's
 * fiscal country is Australia (exact code comparison), otherwise the
 * generic result the caller passes in (super()).
 */
export function invoiceReportName(
  fiscalCountryCode: string | null | undefined,
  fallbackReportName: string,
): string {
  return fiscalCountryCode === 'AU' ? AU_INVOICE_REPORT : fallbackReportName;
}
