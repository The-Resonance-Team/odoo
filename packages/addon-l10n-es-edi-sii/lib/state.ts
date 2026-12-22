/**
 * SII document state decisions.
 *
 * Ports `_compute_l10n_es_edi_sii_data` (l10n_es_edi_sii/models/account_move.py:130-147)
 * and the state/response bookkeeping of `_post_to_web_service`
 * (models/l10n_es_edi_sii_document.py:318-378).
 */
import type { SiiDocumentState, SiiMoveState } from './types';

export interface SiiDocumentSummary {
  readonly id: number;
  readonly state: SiiDocumentState;
  /** `create_date`, ISO-8601; compared lexicographically like Odoo's datetime tuple. */
  readonly createDate: string;
  readonly csv?: string | null;
  readonly responseMessage?: string | null;
}

export interface SiiMoveStateInfo {
  readonly state: SiiMoveState | null;
  readonly lastDocumentId: number | null;
  readonly csv: string | null;
  readonly error: string | null;
}

/**
 * The computed `l10n_es_edi_sii_state`, `l10n_es_edi_sii_last_document_id`,
 * `l10n_es_edi_csv` and `l10n_es_edi_sii_error` of a move. The latest document
 * wins by `(create_date, id)`; an `accepted` document is shown as `sent`.
 */
export function moveSiiState(
  isRequired: boolean,
  documents: readonly SiiDocumentSummary[],
): SiiMoveStateInfo {
  if (!isRequired || documents.length === 0) {
    return {
      state: isRequired ? 'to_send' : null,
      lastDocumentId: null,
      csv: null,
      error: null,
    };
  }

  let latest = documents[0]!;
  for (const document of documents.slice(1)) {
    if (
      document.createDate > latest.createDate ||
      (document.createDate === latest.createDate && document.id > latest.id)
    ) {
      latest = document;
    }
  }

  return {
    state: latest.state === 'accepted' ? 'sent' : latest.state,
    lastDocumentId: latest.id,
    csv: latest.csv ?? null,
    error: latest.responseMessage ?? null,
  };
}

export interface SiiResponseOutcome {
  readonly success: boolean;
  readonly acceptedWithErrors?: boolean;
  readonly error1117?: boolean;
  readonly responseMessage?: string | null;
  readonly csv?: string | null;
}

/** What `_post_to_web_service` writes back after one web-service response. */
export interface SiiDocumentUpdate {
  /** The new state; null when Odoo leaves the document untouched (1117 retry). */
  readonly state: SiiDocumentState | null;
  /** `undefined` leaves the field, `null` clears it (Odoo writes False). */
  readonly csv?: string | null;
  readonly responseMessage?: string | null;
  /** Chatter message posted on the move. */
  readonly postMessage?: string;
  /** `move.button_cancel()` after a successful cancellation. */
  readonly cancelMove: boolean;
  /** Store the JSON payload as the document attachment. */
  readonly attachPayload: boolean;
  /** The caller must resend with `error_1117` in context. */
  readonly retry1117: boolean;
}

/**
 * The write-back plan of one document from its web-service outcome. `state`
 * is the document's state before the call; `moveState` is `account.move.state`.
 */
export function documentStateForResponse(
  outcome: SiiResponseOutcome,
  state: SiiDocumentState,
  moveState: string,
): SiiDocumentUpdate {
  if (outcome.error1117) {
    return { state: null, cancelMove: false, attachPayload: false, retry1117: true };
  }

  if (!outcome.success) {
    const message = outcome.responseMessage ?? 'Unknown Error';
    return {
      state,
      responseMessage: message,
      postMessage: `The document was rejected by SII with the following error: ${message}`,
      cancelMove: false,
      attachPayload: false,
      retry1117: false,
    };
  }

  let newState: SiiDocumentState = state === 'to_cancel' ? 'cancelled' : 'accepted';
  if (outcome.acceptedWithErrors) newState = 'accepted_with_errors';
  const message = outcome.responseMessage ?? 'Success';

  const messages: Record<string, string> = {
    accepted: 'The document was accepted by SII.',
    accepted_with_errors: `The document was accepted by SII with the following error: ${message}`,
    cancelled: 'The document was cancelled by SII.',
  };

  return {
    state: newState,
    csv: outcome.csv ?? null,
    responseMessage: newState === 'accepted_with_errors' ? message : null,
    postMessage: messages[newState],
    cancelMove: newState === 'cancelled' && moveState === 'posted',
    attachPayload: newState === 'accepted' || newState === 'accepted_with_errors',
    retry1117: false,
  };
}
