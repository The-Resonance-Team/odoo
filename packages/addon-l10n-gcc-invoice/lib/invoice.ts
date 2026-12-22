import { isGccCountry, type GccCountry } from './country';

/** The GCC invoice report template, `l10n_gcc_invoice.l10n_gcc_report_invoice_document`. */
export const GCC_INVOICE_REPORT = 'l10n_gcc_invoice.l10n_gcc_report_invoice_document';

/** The template `account.move._get_name_invoice_report` returns by default. */
export const DEFAULT_INVOICE_REPORT = 'account.report_invoice_document';

/**
 * `account.move._get_name_invoice_report`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:22-26`): return
 * the GCC report when the company's country is in the GCC group, otherwise
 * the inherited default (`account.report_invoice_document` in `account`).
 */
export function gccInvoiceReportName(
  country: GccCountry | null | undefined,
  defaultReport: string = DEFAULT_INVOICE_REPORT,
): string {
  return isGccCountry(country) ? GCC_INVOICE_REPORT : defaultReport;
}

/**
 * `account.move._l10n_gcc_get_invoice_title`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:28-31`): the
 * default hook returns no custom title; inheriting modules override it. Odoo
 * returns `False`, modelled here as `null`.
 */
export function gccInvoiceTitle(): string | null {
  return null;
}
