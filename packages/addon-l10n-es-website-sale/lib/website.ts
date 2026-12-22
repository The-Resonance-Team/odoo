// Website simplified-invoice journal field and compute.
//
// Source: odoo-old/addons/l10n_es_website_sale/models/website.py:7-29
// (Odoo 20 @ 67611077d3ee).
import {
  SIMPLIFIED_JOURNAL_CODE,
  SIMPLIFIED_JOURNAL_TYPE,
  type SimplifiedJournalReference,
} from './simplified-journal';

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly DomainLeaf[];

/** Field label (website.py:8). */
export const SIMPLIFIED_INVOICE_JOURNAL_LABEL = 'Simplified Invoice Journal';

/** Field help text (website.py:15). */
export const SIMPLIFIED_INVOICE_JOURNAL_HELP =
  'Journal used for simplified invoices generated from eCommerce.';

/** `domain="[('type', '=', 'sale')]"` on the field (website.py:13). */
export const SIMPLIFIED_INVOICE_JOURNAL_FIELD_DOMAIN: Domain = [
  ['type', '=', SIMPLIFIED_JOURNAL_TYPE],
];

/**
 * Search domain of the fallback branch (website.py:25-29). Odoo prepends
 * `journal._check_company_domain(website.company_id)`, which is
 * `[('company_id', 'in', [company.id, False])]` (odoo/orm/models.py:3339-3346).
 * The search runs with `limit=1` as the sudo user; those are ORM concerns of
 * the caller.
 */
export function esSimplifiedInvoiceJournalSearchDomain(companyId: number): Domain {
  return [
    ['company_id', 'in', [companyId, false]],
    ['type', '=', SIMPLIFIED_JOURNAL_TYPE],
    ['code', '=', SIMPLIFIED_JOURNAL_CODE],
  ];
}

/**
 * `_compute_simplified_invoice_journal_id` (website.py:19-29): the
 * chart-template ref wins and the company-scoped SINV search is only the
 * fallback (`ref(...) or search(...)`). Odoo's `or` treats an empty recordset
 * as false; here an absent journal is null.
 */
export function esSelectSimplifiedInvoiceJournal(
  chartTemplateRef: SimplifiedJournalReference | null,
  searchedJournal: SimplifiedJournalReference | null,
): SimplifiedJournalReference | null {
  return chartTemplateRef ?? searchedJournal;
}
