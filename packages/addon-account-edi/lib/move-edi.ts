// Pure ports of the account.move EDI flow plans of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_move.py
//   _is_ready_to_be_sent                     :222-231
//   _post                                   :233-265
//   button_cancel                           :275-285
//   _edi_allow_button_draft                 :287-289
//   button_draft                            :291-305
//   button_cancel_posted_moves              :307-325
//   button_abandon_cancel_posted_posted_moves :327-341
//
// The functions return plans (values to write, ids to create or unlink)
// instead of writing. The fiscal-lock check and the chatter messages stay in
// the caller.

import type { EdiDocumentState } from './edi-state';

export interface PostEdiFormatDecision {
  readonly id: string;
  /** `_get_move_applicability(move)` is truthy. */
  readonly applicable: boolean;
  /** `_check_move_configuration(move)`. */
  readonly errors: readonly string[];
  readonly existingDocumentIds: readonly string[];
}

export interface PostEdiMoveInput {
  readonly id: string;
  /** `move.journal_id.edi_format_ids`. */
  readonly formats: readonly PostEdiFormatDecision[];
}

export interface EdiPostPlan {
  readonly errors: readonly {
    readonly moveId: string;
    readonly formatId: string;
    readonly messages: readonly string[];
  }[];
  readonly writes: readonly {
    readonly documentId: string;
    readonly values: { readonly state: 'to_send'; readonly attachmentId: false };
  }[];
  readonly creates: readonly {
    readonly moveId: string;
    readonly formatId: string;
    readonly values: { readonly state: 'to_send' };
  }[];
}

/**
 * _post (account_move.py:233-265): for each posted move and each EDI format
 * of its journal, an applicable format with configuration errors is an error;
 * an existing document is reset to 'to_send' without attachment, a missing
 * one is created. Odoo raises a UserError on the first error; the caller
 * decides that from the returned errors.
 */
export function planEdiDocumentsOnPost(moves: readonly PostEdiMoveInput[]): EdiPostPlan {
  const errors: { moveId: string; formatId: string; messages: readonly string[] }[] = [];
  const writes: { documentId: string; values: { state: 'to_send'; attachmentId: false } }[] = [];
  const creates: { moveId: string; formatId: string; values: { state: 'to_send' } }[] = [];
  for (const move of moves) {
    for (const format of move.formats) {
      if (!format.applicable) {
        continue;
      }
      if (format.errors.length > 0) {
        errors.push({ moveId: move.id, formatId: format.id, messages: format.errors });
        continue;
      }
      for (const documentId of format.existingDocumentIds) {
        writes.push({ documentId, values: { state: 'to_send', attachmentId: false } });
      }
      if (format.existingDocumentIds.length === 0) {
        creates.push({ moveId: move.id, formatId: format.id, values: { state: 'to_send' } });
      }
    }
  }
  return { errors, writes, creates };
}

export interface EdiDocumentFlowRef {
  readonly id: string;
  readonly state: EdiDocumentState | false;
}

/**
 * button_cancel (account_move.py:275-285): documents not yet sent are
 * cancelled; sent documents await cancellation. Both clear the error and the
 * blocking level.
 */
export function planEdiDocumentsOnCancel(documents: readonly EdiDocumentFlowRef[]): {
  readonly cancelledIds: readonly string[];
  readonly toCancelIds: readonly string[];
} {
  return {
    cancelledIds: documents
      .filter((document) => document.state !== 'sent')
      .map((document) => document.id),
    toCancelIds: documents
      .filter((document) => document.state === 'sent')
      .map((document) => document.id),
  };
}

/**
 * button_draft (account_move.py:291-305): every document clears its error and
 * blocking level, and the documents still to send are unlinked. The draft
 * itself refuses when a document was already sent (see
 * `allowButtonDraft`).
 */
export function planEdiDocumentsOnDraft(documents: readonly EdiDocumentFlowRef[]): {
  readonly resetIds: readonly string[];
  readonly unlinkIds: readonly string[];
} {
  return {
    resetIds: documents.map((document) => document.id),
    unlinkIds: documents
      .filter((document) => document.state === 'to_send')
      .map((document) => document.id),
  };
}

/**
 * _edi_allow_button_draft (account_move.py:287-289): going back to draft is
 * allowed while the cancel button is not shown.
 */
export function allowButtonDraft(showCancelButton: boolean): boolean {
  return !showCancelButton;
}

/**
 * _is_ready_to_be_sent (account_move.py:222-231): the super decision still
 * holds, and no document is waiting to be sent.
 */
export function isReadyToBeSent(
  superReady: boolean,
  documents: readonly EdiDocumentFlowRef[],
): boolean {
  if (!superReady) {
    return false;
  }
  return !documents.some((document) => document.state === 'to_send');
}

export interface CancelableEdiDocument {
  readonly id: string;
  readonly moveId: string;
  readonly state: EdiDocumentState | false;
  readonly needsWebServices: boolean;
  /** `_get_move_applicability(move)` has a 'cancel' entry. */
  readonly hasCancelMethod: boolean;
}

export interface EdiCancelPostedPlan {
  readonly selectedIds: readonly string[];
  readonly moveIdsToNotify: readonly string[];
  readonly values: {
    readonly state: 'to_cancel' | 'sent';
    readonly error: false;
    readonly blockingLevel: false;
  };
}

function planCancelPosted(
  documents: readonly CancelableEdiDocument[],
  state: 'to_cancel' | 'sent',
): EdiCancelPostedPlan {
  const selected = documents.filter((document) =>
    state === 'to_cancel'
      ? document.needsWebServices && document.state === 'sent' && document.hasCancelMethod
      : document.state === 'to_cancel' && document.hasCancelMethod,
  );
  const moveIdsToNotify: string[] = [];
  for (const document of selected) {
    if (!moveIdsToNotify.includes(document.moveId)) {
      moveIdsToNotify.push(document.moveId);
    }
  }
  return {
    selectedIds: selected.map((document) => document.id),
    moveIdsToNotify,
    values: { state, error: false, blockingLevel: false },
  };
}

/**
 * button_cancel_posted_moves (account_move.py:307-325): a sent web-service
 * document whose format can cancel is marked to cancel, and its move gets a
 * chatter message. The fiscal-lock check stays in the caller.
 */
export function planCancelPostedMoves(
  documents: readonly CancelableEdiDocument[],
): EdiCancelPostedPlan {
  return planCancelPosted(documents, 'to_cancel');
}

/**
 * button_abandon_cancel_posted_posted_moves (account_move.py:327-341):
 * documents awaiting cancellation whose format can cancel go back to sent.
 * Unlike the cancel request, this does not check the format's web service.
 */
export function planAbandonCancelPostedMoves(
  documents: readonly CancelableEdiDocument[],
): EdiCancelPostedPlan {
  return planCancelPosted(documents, 'sent');
}
