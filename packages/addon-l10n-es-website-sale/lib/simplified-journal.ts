// Shared simplified-invoice journal constants.
//
// Source: odoo-old/addons/l10n_es_website_sale (Odoo 20 @ 67611077d3ee).

/** Journal code created by the Spanish chart template (account_chart_template.py:27). */
export const SIMPLIFIED_JOURNAL_CODE = 'SINV';

/** Journal type: a sale journal (account_chart_template.py:26, website.py:13). */
export const SIMPLIFIED_JOURNAL_TYPE = 'sale';

/** English source of the translated journal name (account_chart_template.py:25). */
export const SIMPLIFIED_JOURNAL_NAME = 'Simplified Invoice';

/** Chart-template key of the journal (account_chart_template.py:31, website.py:24). */
export const SIMPLIFIED_JOURNAL_XMLID = 'simplified_journal';

/** A journal reduced to what the pure decisions read: its database id. */
export interface SimplifiedJournalReference {
  readonly id: number;
}
