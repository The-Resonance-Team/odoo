/** ISO code of New Zealand, the country l10n_nz sets as fiscal country. */
export const NZ_COUNTRY_CODE = 'NZ';

/** QWeb template xmlid the addon selects for NZ invoices. */
export const NZ_INVOICE_REPORT_TEMPLATE = 'l10n_nz.report_invoice_document';

/** Values _get_name_invoice_report reads from the move's company. */
export interface NzInvoiceReportInput {
  /** Whether l10n_nz.report_invoice_document resolves in the environment. */
  readonly templateAvailable: boolean;
  /** company_id.account_fiscal_country_id.code, or null when unset. */
  readonly companyFiscalCountryCode: string | null;
}

/** Whether a country code is New Zealand's. */
export function isNzFiscalCountry(code: string | null): boolean {
  return code === NZ_COUNTRY_CODE;
}

/**
 * AccountMove._get_name_invoice_report (l10n_nz/models/account_move.py:8-13).
 * Returns the NZ invoice template when it exists and the company's fiscal
 * country is NZ; null means the caller keeps super()'s report name.
 */
export function nzInvoiceReportName(input: NzInvoiceReportInput): string | null {
  if (input.templateAvailable && isNzFiscalCountry(input.companyFiscalCountryCode)) {
    return NZ_INVOICE_REPORT_TEMPLATE;
  }
  return null;
}
