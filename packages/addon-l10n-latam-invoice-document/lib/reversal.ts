import { formatDocumentNumber } from './document-type';
import type { MoveType } from './types';

/**
 * `account.move.reversal._reverse_type_map`
 * (wizards/account_move_reversal.py:28-38): the move type of the move the
 * wizard creates. Unlike account's TYPE_REVERSE_MAP, receipts reverse into the
 * opposite receipt and there is no out_refund case, so it returns null. Null is
 * also Odoo's `match.get` miss.
 */
export function reverseTypeMap(moveType: MoveType | string): string | null {
  switch (moveType) {
    case 'entry':
      return 'entry';
    case 'out_invoice':
      return 'out_refund';
    case 'in_invoice':
      return 'in_refund';
    case 'in_refund':
      return 'in_invoice';
    case 'out_receipt':
      return 'in_receipt';
    case 'in_receipt':
      return 'out_receipt';
    default:
      return null;
  }
}

/**
 * `_compute_document_type` (account_move_reversal.py:40-46): keep the selected
 * document type while it is available, otherwise take the first available one
 * or clear it.
 */
export function selectReversalDocumentType(input: {
  readonly currentId: number | null;
  readonly availableIds: readonly number[];
}): number | null {
  if (input.currentId !== null && input.availableIds.includes(input.currentId)) {
    return input.currentId;
  }
  return input.availableIds.length > 0 ? input.availableIds[0] : null;
}

export interface ReversalDocumentsInfoInput {
  /** `len(record.move_ids)`. */
  readonly moveCount: number;
  /** Names of the selected moves whose `l10n_latam_use_documents` is true. */
  readonly documentsMoveNames: readonly string[];
  readonly journalUseDocuments: boolean;
}

export interface ReversalDocumentsInfo {
  readonly useDocuments: boolean;
  /** The UserError message, or null. */
  readonly error: string | null;
  /** Odoo builds the refund move to read its available document types. */
  readonly needsRefundDocumentTypes: boolean;
}

/**
 * `_compute_documents_info` (account_move_reversal.py:48-68) for one wizard
 * record: reversing several moves is only allowed when none of them uses
 * documents, a single move follows its journal, and the refund's available
 * document types are read only when documents are used.
 */
export function reversalDocumentsInfo(input: ReversalDocumentsInfoInput): ReversalDocumentsInfo {
  if (input.moveCount > 1) {
    if (input.documentsMoveNames.length > 0) {
      return {
        useDocuments: false,
        error: `You can only reverse documents with legal invoicing documents from Latin America one at a time.\nProblematic documents: ${input.documentsMoveNames.join(', ')}`,
        needsRefundDocumentTypes: false,
      };
    }
    return { useDocuments: false, error: null, needsRefundDocumentTypes: false };
  }
  const useDocuments = input.journalUseDocuments;
  return { useDocuments, error: null, needsRefundDocumentTypes: useDocuments };
}

/**
 * `_prepare_default_reversal` LATAM values (account_move_reversal.py:70-78):
 * the wizard's document type and number go into the new move. Odoo reads
 * `.id`, which is False on an empty recordset.
 */
export function reversalDefaultValues(input: {
  readonly documentTypeId: number | null;
  readonly documentNumber: string | null;
}): {
  readonly l10n_latam_document_type_id: number | null;
  readonly l10n_latam_document_number: string | null;
} {
  return {
    l10n_latam_document_type_id: input.documentTypeId,
    l10n_latam_document_number: input.documentNumber,
  };
}

/**
 * `_compute_l10n_latam_manual_document_number`
 * (account_move_reversal.py:16-26): the wizard builds a refund move with the
 * wizard's journal; its manual-number flag is true only for a purchase journal
 * that uses documents.
 */
export function reversalManualDocumentNumber(input: {
  readonly hasJournal: boolean;
  readonly journalUseDocuments: boolean;
  readonly journalType: string | null;
}): boolean {
  return input.hasJournal && input.journalUseDocuments && input.journalType === 'purchase';
}

/**
 * `_onchange_l10n_latam_document_number` (account_move_reversal.py:80-87):
 * the document number formatted by the selected type's
 * `_format_document_number`. Odoo also calls the formatter when the number is
 * unset (False); the base formatter returns it unchanged, so the port returns
 * null without calling a custom formatter.
 */
export function onchangeReversalDocumentNumber(input: {
  readonly documentTypeId: number | null;
  readonly documentNumber: string | null;
  readonly format?: (documentNumber: string) => string;
}): string | null {
  if (input.documentTypeId === null || input.documentNumber === null) {
    return input.documentNumber;
  }
  const format = input.format ?? formatDocumentNumber;
  return format(input.documentNumber);
}
