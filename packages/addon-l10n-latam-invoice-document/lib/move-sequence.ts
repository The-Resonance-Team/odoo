import type { Domain } from './types';

/**
 * `_deduce_sequence_number_reset` (account_move.py:145-149): documents moves
 * never reset their sequence. Null means the caller runs the base heuristic.
 */
export function deduceSequenceNumberReset(useDocuments: boolean): 'never' | null {
  return useDocuments ? 'never' : null;
}

/**
 * `_get_last_sequence_domain` (account_move.py:151-155): documents moves pass
 * `no_anti_regex=True` in the context so the base domain keeps the prefix
 * literally. The value is returned for every move; false for the others.
 */
export function noAntiRegexContext(useDocuments: boolean): boolean {
  return useDocuments;
}

/**
 * `_skip_format_document_number` (account_move.py:157-160): the base hook
 * skips nothing. Localizations override it.
 */
export function skipFormatDocumentNumber(): false {
  return false;
}

export interface StartingSequenceInput {
  readonly useDocuments: boolean;
  readonly hasDocumentType: boolean;
  readonly docCodePrefix: string | null;
}

/**
 * `_get_starting_sequence` (account_move.py:162-169): documents moves start
 * from the document type prefix and eight zeroes, or from an empty pattern
 * without a document type. Null means the caller runs the base compute. Odoo's
 * `%s` renders an unset prefix as "False", preserved here.
 */
export function computeStartingSequence(input: StartingSequenceInput): string | null {
  if (!input.useDocuments) {
    return null;
  }
  if (!input.hasDocumentType) {
    return '';
  }
  return `${input.docCodePrefix ?? 'False'} 00000000`;
}

/**
 * `_compute_made_sequence_gap` (account_move.py:236-240): documents moves have
 * no made sequence gap; null means the caller runs the base compute.
 */
export function computeMadeSequenceGap(useDocuments: boolean): false | null {
  return useDocuments ? false : null;
}

/**
 * `_set_next_made_sequence_gap` (account_move.py:242-244): only the moves that
 * do not use documents delegate to the base implementation.
 */
export function shouldSetNextMadeSequenceGap(useDocuments: boolean): boolean {
  return !useDocuments;
}

/**
 * `_search_l10n_latam_use_documents` (account_move.py:246-249): the search
 * domain for the '=' and '!=' operators. Null is Odoo's NotImplemented, which
 * makes the ORM fall back to a Python search.
 */
export function searchUseDocuments(operator: string, value: unknown): Domain | null {
  if (operator !== '=' && operator !== '!=') {
    return null;
  }
  return [
    ['journal_id.l10n_latam_use_documents', operator, value],
    ['move_type', '!=', 'in_receipt'],
  ];
}
