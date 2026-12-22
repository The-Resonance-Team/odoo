// Document and move state decisions.
import type { VerifactuDocumentState, VerifactuDocumentType, VerifactuMoveState } from './types';

/**
 * The fields of one `l10n_es_edi_verifactu.document` the decisions read. Arrays are
 * expected in Odoo's default `_order` (create_date DESC, id DESC), the order of
 * `recordset.sorted()` (odoo/orm/models.py:5744-5772).
 */
export interface VerifactuDocumentLike {
  documentType: VerifactuDocumentType;
  state: VerifactuDocumentState | null;
  hasJsonAttachment?: boolean;
  errors?: string | null;
}

/** `_filter_waiting` (verifactu_document.py:301-302): no state yet, JSON generated. */
export function isWaiting(document: VerifactuDocumentLike): boolean {
  return !document.state && Boolean(document.hasJsonAttachment);
}

export function filterWaiting<T extends VerifactuDocumentLike>(documents: T[]): T[] {
  return documents.filter(isWaiting);
}

/**
 * `_get_last` (verifactu_document.py:304-305): the most recent document of a type that has a
 * JSON attachment. Relies on the input order (most recent first).
 */
export function lastDocument<T extends VerifactuDocumentLike>(
  documents: T[],
  documentType: VerifactuDocumentType,
): T | null {
  return (
    documents.find((doc) => doc.documentType === documentType && doc.hasJsonAttachment) ?? null
  );
}

/**
 * `_get_state` (verifactu_document.py:307-321): the most recent registered (accepted or
 * registered with errors) document wins; a cancellation makes the move `cancelled`.
 * Otherwise a rejected document, then an invalid one, is reported.
 */
export function documentState(documents: VerifactuDocumentLike[]): VerifactuMoveState | null {
  const lastRegistered = documents.find(
    (doc) => doc.state === 'registered_with_errors' || doc.state === 'accepted',
  );
  if (lastRegistered) {
    return lastRegistered.documentType === 'cancellation' ? 'cancelled' : lastRegistered.state;
  }
  if (documents.some((doc) => doc.state === 'rejected')) return 'rejected';
  if (documents.some((doc) => doc.state === 'invalid')) return 'invalid';
  return null;
}

export type WarningLevel = 'warning' | 'danger' | 'info';

export interface MoveWarningInput {
  lastDocument: VerifactuDocumentLike | null;
  /** `account.move.state` (draft, posted, cancel). */
  moveState: string;
  moveVerifactuState: VerifactuMoveState | null;
}

export interface MoveWarning {
  warning: string | null;
  warningLevel: WarningLevel | null;
}

/**
 * `_compute_l10n_es_edi_verifactu_warning` (account_move.py:97-125): the last document's Aeat
 * errors, a modification warning on a draft that was already sent or is waiting, and the
 * waiting notice appended last. Odoo stores HTML; the English text is returned here.
 */
export function moveWarning(input: MoveWarningInput): MoveWarning {
  const last = input.lastDocument;
  let warning: string | null = null;
  let warningLevel: WarningLevel | null = null;

  if (last?.state === 'registered_with_errors') {
    warning = last.errors ?? null;
    warningLevel = 'warning';
  } else if (last?.errors) {
    warning = last.errors;
    warningLevel = 'danger';
  } else if (input.moveState === 'draft') {
    if (input.moveVerifactuState) {
      warning =
        'You are modifying a journal entry for which a Veri*Factu document has been sent to the AEAT already.';
      warningLevel = 'warning';
    } else if (last && isWaiting(last)) {
      warning =
        'You are modifying a journal entry for which a Veri*Factu document is waiting to be sent.';
      warningLevel = 'warning';
    }
  }

  if (last && isWaiting(last)) {
    warning = `${warning ? warning + '\n' : ''}A Veri*Factu document is waiting to be sent as soon as possible.`;
    warningLevel = warningLevel ?? 'info';
  }
  return { warning, warningLevel };
}

/**
 * The Veri*Factu part of `_compute_show_reset_to_draft_button` (account_move.py:127-139):
 * resetting is blocked once registered (accepted, registered with errors, cancelled) or while
 * a document waits to be sent. Returns whether the super value may stay.
 */
export function allowsResetToDraft(input: {
  moveVerifactuState: VerifactuMoveState | null;
  documentsWaiting: boolean;
}): boolean {
  if (
    input.moveVerifactuState === 'registered_with_errors' ||
    input.moveVerifactuState === 'accepted' ||
    input.moveVerifactuState === 'cancelled' ||
    input.documentsWaiting
  ) {
    return false;
  }
  return true;
}

/**
 * The grouping of `_fill_sale_purchase_dashboard_data` (account_journal_dashboard.py:7-27):
 * sale journals of Veri*Factu companies count their moves with state rejected or invalid.
 * Odoo groups the moves with `read_group`; the caller supplies one row per move.
 */
export function rejectedCountsByJournal(
  moves: Array<{ journalId: string; state: VerifactuMoveState | null }>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const move of moves) {
    if (move.state === 'rejected' || move.state === 'invalid') {
      counts[move.journalId] = (counts[move.journalId] ?? 0) + 1;
    }
  }
  return counts;
}
