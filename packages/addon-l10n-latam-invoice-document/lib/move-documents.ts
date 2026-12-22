import { formatDocumentNumber } from './document-type';
import type { MoveState, MoveType } from './types';

/**
 * `_is_manual_document_number` (account_move.py:98-99): purchase journals
 * number their documents manually, every other journal uses a sequence.
 */
export function isManualDocumentNumber(journalType: string | null): boolean {
  return journalType === 'purchase';
}

/**
 * `_compute_l10n_latam_use_documents` (account_move.py:101-104): the move uses
 * documents when its journal does, except for vendor receipts.
 */
export function computeMoveUseDocuments(input: {
  readonly journalUseDocuments: boolean;
  readonly moveType: MoveType | string;
}): boolean {
  return input.journalUseDocuments && input.moveType !== 'in_receipt';
}

export interface ManualDocumentNumberInput {
  readonly hasJournal: boolean;
  readonly useDocuments: boolean;
  readonly journalType: string | null;
}

/**
 * `_compute_l10n_latam_manual_document_number` (account_move.py:89-96): a move
 * with a journal that uses documents is manual exactly when the journal is a
 * purchase journal; every other move is false.
 */
export function computeManualDocumentNumber(input: ManualDocumentNumberInput): boolean {
  if (!input.hasJournal || !input.useDocuments) {
    return false;
  }
  return isManualDocumentNumber(input.journalType);
}

export interface MoveDocumentNumberInput {
  readonly name: string | null;
  readonly docCodePrefix: string | null;
}

/**
 * `_compute_l10n_latam_document_number` (account_move.py:106-116): the move
 * name without the document-type prefix, or null when the move has no name yet
 * (Odoo False and '/'). Python's `name.split(" ", 1)[-1]` keeps everything
 * after the first space, or the whole string when there is none.
 */
export function computeMoveDocumentNumber(input: MoveDocumentNumberInput): string | null {
  const { name } = input;
  if (!name || name === '/') {
    return null;
  }
  if (!input.docCodePrefix) {
    return name;
  }
  const space = name.indexOf(' ');
  return space === -1 ? name : name.slice(space + 1);
}

export interface InverseMoveDocumentNumberInput {
  readonly documentTypeId: number | null;
  readonly docCodePrefix: string | null;
  readonly documentNumber: string | null;
  /** `_skip_format_document_number` (account_move.py:157-160). */
  readonly skipFormat?: boolean;
  /** The localization's `_format_document_number` override. */
  readonly format?: (documentNumber: string) => string;
}

export interface InverseMoveDocumentNumberResult {
  readonly documentNumber: string | null;
  /** True when Odoo would write the formatted number back to the field. */
  readonly documentNumberChanged: boolean;
  readonly name: string | null;
}

/**
 * `_inverse_l10n_latam_document_number` (account_move.py:118-129) for one
 * move: null when no document type is selected (Odoo's recordset filter skips
 * it). Without a number the name is cleared; otherwise the number is formatted
 * (unless the localization skips it) and the name becomes
 * `"{doc_code_prefix} {number}"`. Odoo's `%s` renders an unset prefix as
 * "False", preserved here.
 */
export function inverseMoveDocumentNumber(
  input: InverseMoveDocumentNumberInput,
): InverseMoveDocumentNumberResult | null {
  if (input.documentTypeId === null) {
    return null;
  }
  if (!input.documentNumber) {
    return { documentNumber: input.documentNumber, documentNumberChanged: false, name: null };
  }
  const format = input.format ?? formatDocumentNumber;
  const formatted = input.skipFormat ? input.documentNumber : format(input.documentNumber);
  return {
    documentNumber: formatted,
    documentNumberChanged: formatted !== input.documentNumber,
    name: `${input.docCodePrefix ?? 'False'} ${formatted}`,
  };
}

export interface ResetMoveNameInput {
  readonly useDocuments: boolean;
  readonly documentTypeId: number | null;
  readonly manualDocumentNumber: boolean;
  readonly state: MoveState;
  readonly postedBefore: boolean;
}

/**
 * `_onchange_l10n_latam_document_type_id` (account_move.py:131-137): a draft,
 * never-posted, sequence-numbered documents move clears its name when the
 * document type changes so it is recomputed.
 */
export function shouldResetMoveName(input: ResetMoveNameInput): boolean {
  return (
    input.useDocuments &&
    input.documentTypeId !== null &&
    !input.manualDocumentNumber &&
    input.state === 'draft' &&
    !input.postedBefore
  );
}

/**
 * `_compute_name_placeholder` (account_move.py:83-87): documents moves show no
 * placeholder; null means the caller runs the base compute for the others.
 */
export function computeNamePlaceholderPlan(useDocuments: boolean): false | null {
  return useDocuments ? false : null;
}

/**
 * `_compute_highest_name` (account_move.py:139-143): manual-number moves have
 * no highest name (''); null means the caller runs the base compute.
 */
export function computeHighestName(manualDocumentNumber: boolean): '' | null {
  return manualDocumentNumber ? '' : null;
}
