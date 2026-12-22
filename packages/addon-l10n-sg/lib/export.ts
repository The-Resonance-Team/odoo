/**
 * Export/report-routing decisions of l10n_sg.
 *
 * _get_name_invoice_report (account_move.py:18-23) chooses the SG tax-invoice
 * QWeb template; the template itself is out of scope. The Peppol document
 * types (res_company.py:12-24) are the legacy InvoiceNow formats l10n_sg
 * registers for receiving.
 */

export const SG_INVOICE_REPORT = 'l10n_sg.report_invoice_document';

/**
 * _get_name_invoice_report (account_move.py:18-23): a GST-registered SG
 * company (fiscal country SG and a non-empty vat) issues a "tax invoice",
 * otherwise the fallback (the base account.report_invoice_document) decides.
 */
export function sgInvoiceReportName(input: {
  readonly fiscalCountryCode: string | null | undefined;
  readonly companyVat: string | null | undefined;
  readonly fallback?: string;
}): string {
  if (input.fiscalCountryCode === 'SG' && input.companyVat) return SG_INVOICE_REPORT;
  return input.fallback ?? 'account.report_invoice_document';
}

/**
 * The l10n_sg entry of _peppol_modules_document_types (res_company.py:12-24):
 * Billing International Singapore 3.0, registered for receiving only.
 */
export const SG_PEPPOL_DOCUMENT_TYPES: Readonly<Record<string, string>> = {
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0::2.1':
    'Billing International Singapore 3.0 Invoice',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0::2.1':
    'Billing International Singapore 3.0 CreditNote',
};

/**
 * _peppol_modules_document_types (res_company.py:12-24): the base mapping
 * plus the l10n_sg key. Odoo mutates the dict returned by super(); this
 * returns a new object.
 */
export function sgPeppolDocumentTypes(
  existing: Readonly<Record<string, Readonly<Record<string, string>>>> = {},
): Record<string, Record<string, string>> {
  const merged: Record<string, Record<string, string>> = {};
  for (const [key, value] of Object.entries(existing)) merged[key] = { ...value };
  merged['l10n_sg'] = { ...SG_PEPPOL_DOCUMENT_TYPES };
  return merged;
}
