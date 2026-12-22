// Port of the three Bulgarian document selections on account.journal.
//
// Source: odoo-old/addons/l10n_bg_ledger/models/account_journal.py (Odoo 20
// @ 67611077d3ee). The fields themselves are ORM storage; this module keeps
// only the values a pure document-type compute needs.

/**
 * The three `account.journal` selections a move inherits its document type
 * from (account_journal.py:7-9). A Selection value is Odoo false when the
 * journal has none, modelled as null.
 */
export interface BgJournalDocumentSelections {
  /** `l10n_bg_customer_invoice`: used by customer invoices and vendor bills. */
  readonly customerInvoice: string | null;
  /** `l10n_bg_credit_notes`: used by customer and vendor credit notes. */
  readonly creditNotes: string | null;
  /** `l10n_bg_debit_notes`: used by debit notes. */
  readonly debitNotes: string | null;
}

/**
 * The field defaults (account_journal.py:7-9): customer invoices 01, credit
 * notes 03, debit notes 02. Odoo applies them to every journal regardless of
 * its type; only the form view hides the group outside sale and purchase
 * journals, and that view is out of scope.
 */
export const BG_JOURNAL_DOCUMENT_DEFAULTS = {
  customerInvoice: '01',
  creditNotes: '03',
  debitNotes: '02',
} as const satisfies BgJournalDocumentSelections;
