// Pure port of the cancel-flow result handling of Odoo 20.
// Source: odoo-old/addons/account_edi/models/account_edi_document.py
//   _postprocess_cancel_edi_results :138-178
//
// The function returns the writes and the moves to bring back to draft then
// cancel; it performs neither.

import type { MoveState } from '@odoo/addon-account';

import { DEFAULT_BLOCKING_LEVEL, type EdiAttachmentRef, type EdiMoveResult } from './edi-document';
import type { BlockingLevel, EdiDocumentState } from './edi-state';

export interface EdiCancelMoveState {
  readonly state: MoveState;
  /** Every document of the move, current states included. */
  readonly documents: readonly {
    readonly id: string;
    readonly state: EdiDocumentState | false;
    readonly needsWebServices: boolean;
  }[];
}

export interface EdiCancelDocument {
  readonly id: string;
  readonly moveId: string;
  readonly attachment: EdiAttachmentRef | null;
}

export interface EdiCancelDocumentWrite {
  readonly documentId: string;
  readonly unlinkOldAttachmentId?: string;
  readonly values: {
    readonly state?: 'cancelled';
    readonly error: string | false;
    readonly blockingLevel: BlockingLevel | false;
    readonly attachmentId?: false;
  };
}

export interface EdiCancelPlan {
  readonly writes: readonly EdiCancelDocumentWrite[];
  readonly moveIdsToCancel: readonly string[];
}

/**
 * _postprocess_cancel_edi_results (account_edi_document.py:138-178): a
 * success marks the document cancelled, drops its attachment and clears the
 * error. The move goes back to draft then cancel when it is posted and every
 * document is cancelled or needs no web service. A failure stores the error
 * and its blocking level, defaulting to 'error' when the error is truthy.
 */
export function postprocessCancelEdiResults(
  documents: readonly EdiCancelDocument[],
  ediResult: ReadonlyMap<string, EdiMoveResult>,
  moves: ReadonlyMap<string, EdiCancelMoveState>,
): EdiCancelPlan {
  const writes: EdiCancelDocumentWrite[] = [];
  const moveIdsToCancel = new Set<string>();
  for (const document of documents) {
    const moveResult = ediResult.get(document.moveId) ?? {};
    const oldAttachment = document.attachment;
    const unlinkOldAttachmentId =
      oldAttachment && (!oldAttachment.resModel || !oldAttachment.resId)
        ? oldAttachment.id
        : undefined;
    if (moveResult.success === true) {
      writes.push({
        documentId: document.id,
        unlinkOldAttachmentId,
        values: {
          state: 'cancelled',
          error: false,
          blockingLevel: false,
          attachmentId: false,
        },
      });
      const move = moves.get(document.moveId);
      if (
        move &&
        move.state === 'posted' &&
        move.documents.every(
          (moveDocument) =>
            moveDocument.id === document.id ||
            moveDocument.state === 'cancelled' ||
            !moveDocument.needsWebServices,
        )
      ) {
        moveIdsToCancel.add(document.moveId);
      }
    } else {
      writes.push({
        documentId: document.id,
        values: {
          error: moveResult.error ?? false,
          blockingLevel: moveResult.error
            ? moveResult.blockingLevel === undefined
              ? DEFAULT_BLOCKING_LEVEL
              : moveResult.blockingLevel
            : false,
        },
      });
    }
  }
  return { writes, moveIdsToCancel: [...moveIdsToCancel] };
}
