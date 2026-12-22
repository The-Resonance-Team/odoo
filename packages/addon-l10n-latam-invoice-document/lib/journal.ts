import type { JournalType } from './types';

/**
 * `account.journal._compute_l10n_latam_company_use_documents`
 * (account_journal.py:16-19): the journal flag mirrors the company's
 * `_localization_use_documents()` answer.
 */
export function journalCompanyUseDocuments(companyUseDocuments: boolean): boolean {
  return companyUseDocuments;
}

export interface OnchangeCompanyInput {
  readonly journalType: JournalType | string;
  readonly companyUseDocuments: boolean;
}

/**
 * `account.journal._onchange_company` (account_journal.py:21-24): sale and
 * purchase journals default "Use Documents?" to the company hook; every other
 * journal type gets false.
 */
export function onchangeCompanyUseDocuments(input: OnchangeCompanyInput): boolean {
  return (
    (input.journalType === 'sale' || input.journalType === 'purchase') && input.companyUseDocuments
  );
}

/**
 * `account.journal._compute_has_sequence_holes` (account_journal.py:26-30):
 * documents journals never report sequence holes. Null means the caller runs
 * the base compute for the other journals.
 */
export function computeHasSequenceHoles(useDocuments: boolean): false | null {
  return useDocuments ? false : null;
}

/**
 * `account.journal.check_use_document` (account_journal.py:32-37): the flag
 * cannot change once the journal has posted moves. Returns the
 * ValidationError message or null.
 */
export function checkUseDocumentChange(hasPostedMoves: boolean): string | null {
  return hasPostedMoves
    ? 'You can not modify the field "Use Documents?" if there are validated invoices in this journal!'
    : null;
}

/**
 * `account.journal._compute_debit_sequence` (account_journal.py:39-44):
 * documents journals force the debit-note sequence off. Null means the caller
 * runs the base compute.
 */
export function computeDebitSequence(useDocuments: boolean): false | null {
  return useDocuments ? false : null;
}

/**
 * `account.journal._compute_refund_sequence` (account_journal.py:46-51):
 * documents journals force the refund sequence off. Null means the caller runs
 * the base compute.
 */
export function computeRefundSequence(useDocuments: boolean): false | null {
  return useDocuments ? false : null;
}
