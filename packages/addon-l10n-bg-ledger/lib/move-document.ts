// Pure port of the account.move computes of l10n_bg_ledger.
//
// Source: odoo-old/addons/l10n_bg_ledger/models/account_move.py (Odoo 20
// @ 67611077d3ee). Recordsets, stored/computed field wiring and writes stay in
// the caller: these functions decide one move's assigned values.

import type { BgJournalDocumentSelections } from './journal-defaults';

/**
 * `account.move.get_sale_types` / `is_sale_document(include_receipts)`
 * (addons/account/models/account_move.py:7394-7401): customer invoices and
 * refunds, plus customer receipts when include_receipts is set. Vendor
 * documents are never sale documents.
 */
export function isSaleDocument(moveType: string, includeReceipts = false): boolean {
  return (
    moveType === 'out_invoice' ||
    moveType === 'out_refund' ||
    (includeReceipts && moveType === 'out_receipt')
  );
}

export interface BgDocumentTypeInput {
  /** `journal_id` and its BG selections; null when the move has no journal. */
  readonly journal: BgJournalDocumentSelections | null;
  /** `move_type`. */
  readonly moveType: string;
  /** `debit_origin_id` is set (the account_debit_note field). */
  readonly debitOriginId: number | null;
  /** `'debit_origin_id' in move._fields`: account_debit_note is installed. */
  readonly hasDebitOriginField: boolean;
}

export interface BgDocumentTypeResult {
  /** False when Odoo's compute assigns nothing and keeps the current value. */
  readonly assigned: boolean;
  /** The assigned code; null is Odoo's False for an unset journal selection. */
  readonly documentType: string | null;
}

/**
 * `_compute_l10n_bg_document_type` (account_move.py:39-48): with a journal,
 * a linked debit origin wins, then invoices and bills take the journal's
 * customer-invoice type, then credit notes take its credit-note type. Every
 * other move keeps its current value.
 */
export function computeBgDocumentType(input: BgDocumentTypeInput): BgDocumentTypeResult {
  if (!input.journal) {
    return { assigned: false, documentType: null };
  }
  if (input.hasDebitOriginField && input.debitOriginId) {
    return { assigned: true, documentType: input.journal.debitNotes };
  }
  if (input.moveType === 'out_invoice' || input.moveType === 'in_invoice') {
    return { assigned: true, documentType: input.journal.customerInvoice };
  }
  if (input.moveType === 'in_refund' || input.moveType === 'out_refund') {
    return { assigned: true, documentType: input.journal.creditNotes };
  }
  return { assigned: false, documentType: null };
}

export interface BgDocumentNumberInput {
  /** `state`. */
  readonly state: string;
  /** `move_type`. */
  readonly moveType: string;
  /** `name`; null is Odoo false. */
  readonly name: string | null;
  /** `ref`; null is Odoo false. */
  readonly ref: string | null;
}

/**
 * `_compute_l10n_bg_document_number` (account_move.py:50-58): a draft has no
 * document number (empty string), a sale document (receipts included) uses its
 * name, and everything else uses its reference.
 */
export function computeBgDocumentNumber(input: BgDocumentNumberInput): string | null {
  if (input.state === 'draft') {
    return '';
  }
  if (isSaleDocument(input.moveType, true)) {
    return input.name;
  }
  return input.ref;
}
