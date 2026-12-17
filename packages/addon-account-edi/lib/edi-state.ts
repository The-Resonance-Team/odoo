// Pure ports of the account.edi.document state computes of Odoo 20.
// Source: odoo-old/addons/account_edi/models/
//   account.move._compute_edi_state                          :42-55
//   account.move._compute_edi_show_force_cancel_button        :57-60
//   account.move._compute_edi_error_count                     :62-65
//   account.move._compute_edi_error_message                   :67-88
//   account.move._compute_edi_web_services_to_process        :90-100
//   account.move._check_edi_documents_for_reset_to_draft     :102-111
//   account.move._compute_edi_show_cancel_button             :121-136
//   account.move._compute_edi_show_abandon_cancel_button     :138-149
//   account.move._can_force_cancel (account/models/account_move.py) :8271-8276
//
// The functions take plain values: no recordset, ORM, database or access.
// Translated message texts are replaced by a message descriptor; the caller
// renders them.

import type { MoveState } from '@odoo/addon-account';

export type EdiDocumentState = 'to_send' | 'sent' | 'to_cancel' | 'cancelled';

export type BlockingLevel = 'info' | 'warning' | 'error';

export interface EdiDocumentStateInput {
  readonly state: EdiDocumentState | false;
  /** `edi_format_id._needs_web_services()`. */
  readonly needsWebServices: boolean;
  readonly error?: string | false | null;
  readonly blockingLevel?: BlockingLevel | false | null;
}

export type EdiState = 'sent' | 'cancelled' | 'to_send' | 'to_cancel' | false;

/**
 * _compute_edi_state (account_move.py:42-55): the aggregate state of the
 * documents whose EDI format needs a web service. A single shared state wins
 * only for 'sent' and 'cancelled'; otherwise 'to_send' and 'to_cancel' win in
 * that order, and no web-service document means False.
 */
export function computeEdiState(documents: readonly EdiDocumentStateInput[]): EdiState {
  const allStates = new Set(
    documents.filter((document) => document.needsWebServices).map((document) => document.state),
  );
  if (allStates.size === 1 && allStates.has('sent')) {
    return 'sent';
  }
  if (allStates.size === 1 && allStates.has('cancelled')) {
    return 'cancelled';
  }
  if (allStates.has('to_send')) {
    return 'to_send';
  }
  if (allStates.has('to_cancel')) {
    return 'to_cancel';
  }
  return false;
}

/**
 * _compute_edi_error_count (account_move.py:62-65): how many documents carry
 * an error.
 */
export function computeEdiErrorCount(documents: readonly EdiDocumentStateInput[]): number {
  return documents.filter((document) => document.error).length;
}

export type EdiErrorMessage =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'single';
      readonly error: string | false | null;
      readonly blockingLevel: BlockingLevel | false | null;
    }
  | {
      readonly kind: 'count';
      readonly count: number;
      readonly blockingLevel: BlockingLevel;
    };

/**
 * _compute_edi_error_message (account_move.py:67-88): no error clears the
 * message and the level; one error shows that document's own error and level;
 * several errors show a count message whose level is the strongest level
 * present on any document ('error' > 'warning' > 'info').
 */
export function computeEdiErrorMessage(
  documents: readonly EdiDocumentStateInput[],
): EdiErrorMessage {
  const errorCount = computeEdiErrorCount(documents);
  if (errorCount === 0) {
    return { kind: 'none' };
  }
  if (errorCount === 1) {
    const errorDocument = documents.find((document) => document.error);
    return {
      kind: 'single',
      error: errorDocument?.error ?? null,
      blockingLevel: errorDocument?.blockingLevel ?? null,
    };
  }
  const errorLevels = new Set(documents.map((document) => document.blockingLevel));
  if (errorLevels.has('error')) {
    return { kind: 'count', count: errorCount, blockingLevel: 'error' };
  }
  if (errorLevels.has('warning')) {
    return { kind: 'count', count: errorCount, blockingLevel: 'warning' };
  }
  return { kind: 'count', count: errorCount, blockingLevel: 'info' };
}

export interface EdiFormatRef {
  readonly id: string;
  readonly name: string;
  readonly needsWebServices: boolean;
}

export interface EdiWebServiceDocument {
  readonly state: EdiDocumentState | false;
  readonly blockingLevel?: BlockingLevel | false | null;
  readonly format: EdiFormatRef;
}

/**
 * _compute_edi_web_services_to_process (account_move.py:90-100): the names of
 * the formats of the documents that are still to send or to cancel and are
 * not blocked by an error, each format once, joined like Odoo's
 * `', '.join`.
 */
export function computeEdiWebServicesToProcess(
  documents: readonly EdiWebServiceDocument[],
): string {
  const toProcess = documents.filter(
    (document) =>
      (document.state === 'to_send' || document.state === 'to_cancel') &&
      document.blockingLevel !== 'error',
  );
  const names: string[] = [];
  const seen = new Set<string>();
  for (const document of toProcess) {
    if (document.format.needsWebServices && !seen.has(document.format.id)) {
      seen.add(document.format.id);
      names.push(document.format.name);
    }
  }
  return names.join(', ');
}

export interface EdiResetDocument {
  readonly needsWebServices: boolean;
  readonly state: EdiDocumentState | false;
  /** Whether `_get_move_applicability(move)` has a 'cancel' entry. */
  readonly hasCancelMethod: boolean;
}

/**
 * _check_edi_documents_for_reset_to_draft (account_move.py:102-111): False as
 * soon as one web-service document was sent or is awaiting cancellation and
 * its format can cancel it; the move then cannot go back to draft.
 */
export function checkEdiDocumentsForResetToDraft(documents: readonly EdiResetDocument[]): boolean {
  return documents.every(
    (document) =>
      !(
        document.needsWebServices &&
        (document.state === 'sent' || document.state === 'to_cancel') &&
        document.hasCancelMethod
      ),
  );
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:113-119): the EDI
 * documents can only turn the button off, never on, so the super value is
 * kept only when the documents allow a reset.
 */
export function computeShowResetToDraftButton(
  superValue: boolean,
  documents: readonly EdiResetDocument[],
): boolean {
  return superValue && checkEdiDocumentsForResetToDraft(documents);
}

/**
 * _compute_edi_show_cancel_button (account_move.py:121-136): only a posted
 * move shows it, and only when a sent web-service document can still be
 * cancelled.
 */
export function computeEdiShowCancelButton(
  moveState: MoveState,
  documents: readonly EdiResetDocument[],
): boolean {
  if (moveState !== 'posted') {
    return false;
  }
  return documents.some(
    (document) =>
      document.needsWebServices && document.state === 'sent' && document.hasCancelMethod,
  );
}

/**
 * _compute_edi_show_abandon_cancel_button (account_move.py:138-149): shown
 * when a web-service document awaiting cancellation can abandon that request.
 * Unlike the cancel button, it is not restricted to a posted move in the
 * compute itself (the documents only exist on a posted move in practice).
 */
export function computeEdiShowAbandonCancelButton(documents: readonly EdiResetDocument[]): boolean {
  return documents.some(
    (document) =>
      document.needsWebServices && document.state === 'to_cancel' && document.hasCancelMethod,
  );
}

/**
 * _can_force_cancel (account/models/account_move.py:8271-8276): the base hook
 * returns False and no module at the pin overrides it, so the force-cancel
 * button is never shown. The hook stays a function so a later override has a
 * porting seam.
 */
export function canForceCancel(): boolean {
  return false;
}
