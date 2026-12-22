// Shared Odoo 20 selections and plain input shapes for the LATAM document
// ports. The selections are account's (account.move.move_type,
// account.journal.type, account.move.state and the sequence reset), re-exported
// through addon-account's entry point rather than redeclared.
//
// Source: odoo-old/addons/l10n_latam_invoice_document/models/l10n_latam_document_type.py
// and the account models this addon extends (Odoo 20 @ 67611077d3ee).

export type { JournalType, MoveState, MoveType, SequenceNumberReset } from '@odoo/addon-account';

/** The `l10n_latam.document.type.internal_type` selection (l10n_latam_document_type.py:24-27). */
export type LatamInternalType = 'invoice' | 'debit_note' | 'credit_note' | 'all';

/** One `l10n_latam.document.type` record as the pure functions read it. */
export interface LatamDocumentType {
  readonly id: number;
  readonly name: string;
  readonly code: string | null;
  /** `doc_code_prefix`, for example 'FA '. */
  readonly docCodePrefix: string | null;
  readonly internalType: LatamInternalType | null;
  /** `country_id`, the country where the document type is valid. */
  readonly countryId: number | null;
}

/** An Odoo domain: one [field, operator, value] leaf per entry. */
export type Domain = readonly (readonly [field: string, operator: string, value: unknown])[];
