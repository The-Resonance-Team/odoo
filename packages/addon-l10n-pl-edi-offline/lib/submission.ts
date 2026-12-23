// Pure port of the offline submission decisions of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_submit_offline (:369-405)
//
// The KSeF service session, HTTP sending and the ORM writes stay out of scope.

/** account_move.py:402: posted after a successful offline submission. */
export const OFFLINE_SUBMITTED_MESSAGE = 'The offline invoice was submitted to KSeF.';

/** account_move.py:396: KSeF answered without a reference number. */
export const MISSING_OFFLINE_REFERENCE_MESSAGE = 'KSeF did not return an invoice reference number.';

/**
 * The previous-session branch (account_move.py:375-385): without a previous
 * session there is nothing to search; with one, a found invoice is reconciled
 * and a missing one clears the session before a new sending.
 */
export function reusePreviousSession(
  previousSessionId: string | null,
  found: boolean,
): 'skip' | 'reconcile' | 'clear' {
  if (!previousSessionId) {
    return 'skip';
  }
  return found ? 'reconcile' : 'clear';
}

export interface TimeoutRecovery {
  /** The session stored back on the invoice, the one the sending used. */
  readonly sessionId: string | null;
  /** True when the invoice was found in the session and its status applies. */
  readonly reconcile: boolean;
}

/**
 * The timeout branch (account_move.py:386-393): keep the session id, search the
 * session for the invoice hash, and re-raise the timeout when it is absent.
 */
export function timeoutRecovery(sessionId: string | null, found: boolean): TimeoutRecovery {
  return { sessionId, reconcile: found };
}

/** account_move.py:395-397: a falsy reference number is an error. */
export function offlineReferenceError(reference: string | null | undefined): string | null {
  return reference ? null : MISSING_OFFLINE_REFERENCE_MESSAGE;
}

export interface OfflineSentValues {
  readonly l10n_pl_edi_status: 'sent';
  readonly l10n_pl_edi_ref: string;
  readonly l10n_pl_edi_session_id: string;
  readonly l10n_pl_edi_offline_error: false;
  readonly l10n_pl_edi_offline_next_attempt: false;
}

/** The write of a successful submission (account_move.py:397-402). */
export function offlineSentValues(input: {
  readonly reference: string;
  readonly sessionId: string;
}): OfflineSentValues {
  return {
    l10n_pl_edi_status: 'sent',
    l10n_pl_edi_ref: input.reference,
    l10n_pl_edi_session_id: input.sessionId,
    l10n_pl_edi_offline_error: false,
    l10n_pl_edi_offline_next_attempt: false,
  };
}
