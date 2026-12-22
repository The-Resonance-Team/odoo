// Pure state and error decisions for MyInvois documents.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/myinvois_document.py
//   odoo-old/addons/l10n_my_edi/models/account_move.py
// Recordsets, writes, commits and the proxy transport stay in the caller.

import type { MyInvoisState } from './types';

/** `SUBMISSION_MAX_SIZE` (myinvois_document.py:22). */
export const SUBMISSION_MAX_SIZE = 100;
/** `MAX_SUBMISSION_UPDATE` (myinvois_document.py:23). */
export const MAX_SUBMISSION_UPDATE = 25;
/** `CANCELLED_STATES` (myinvois_document.py:24). */
export const CANCELLED_STATES: ReadonlySet<MyInvoisState> = new Set(['invalid', 'cancelled']);

const ACTIVE_STATES: readonly MyInvoisState[] = ['valid', 'rejected'];

export interface DocumentStateLike {
  readonly myinvoisState?: MyInvoisState | null;
  readonly isSuperseded?: boolean;
}

/**
 * `_get_active_myinvois_document` (myinvois_document.py:680-691): the first
 * document that was sent and not cancelled. The input keeps the model order
 * (issuance date desc, id desc); in-progress documents are included on demand.
 */
export function getActiveDocument<T extends DocumentStateLike>(
  documents: readonly T[],
  includingInProgress = false,
): T | undefined {
  const states = includingInProgress ? [...ACTIVE_STATES, 'in_progress'] : ACTIVE_STATES;
  return documents.find(
    (document) => document.myinvoisState && states.includes(document.myinvoisState),
  );
}

/**
 * `_l10n_my_edi_state` compute (account_move.py:61-73): the active state, else
 * the first terminal one. The caller passes terminal states of non-superseded
 * documents, as Odoo's compute filters `is_superseded` before taking the first.
 */
export function computeEdiState(input: {
  readonly activeState?: MyInvoisState | null;
  readonly terminalStates: readonly MyInvoisState[];
}): MyInvoisState | null {
  return input.activeState ?? input.terminalStates[0] ?? null;
}

/** `_compute_l10n_my_edi_is_applicable` (account_move.py:111-124). */
export function isMyinvoisApplicable(input: {
  readonly isInvoice: boolean;
  readonly moveState: string;
  readonly countryCode?: string | null;
  readonly hasProxyUser: boolean;
}): boolean {
  return (
    input.isInvoice &&
    input.moveState === 'posted' &&
    input.countryCode === 'MY' &&
    input.hasProxyUser
  );
}

/** `_compute_highlight_send_button` (account_move.py:93-99): rejected invoices keep the generic button. */
export function highlightSendButton(input: {
  readonly baseHighlight: boolean;
  readonly isApplicable: boolean;
  readonly ediState?: MyInvoisState | null;
}): boolean {
  if (input.isApplicable && input.ediState !== 'rejected') {
    return input.baseHighlight && input.ediState === 'valid';
  }
  return input.baseHighlight;
}

/** `_compute_show_reset_to_draft_button` (account_move.py:81-90): also hidden while validation is in progress. */
export function showResetToDraftButton(input: {
  readonly baseShow: boolean;
  readonly moveState: string;
  readonly ediState?: MyInvoisState | null;
}): boolean {
  if (input.moveState === 'posted' && input.ediState === 'in_progress') {
    return false;
  }
  return input.baseShow;
}

/** `_need_cancel_request` (account_move.py:154-157): an active document blocks draft/cancel too. */
export function needCancelRequest(input: {
  readonly baseNeed: boolean;
  readonly hasActiveDocument: boolean;
}): boolean {
  return input.baseNeed || input.hasActiveDocument;
}

/**
 * `action_invoice_sent` guard (account_move.py:174-183): an invoice cannot be
 * sent by email while its validation is pending. Returns Odoo's message or
 * null.
 */
export function invoiceSentError(ediState?: MyInvoisState | null): string | null {
  if (ediState === 'in_progress') {
    return 'You cannot send invoices that are currently being validated.\nPlease wait for the validation to complete.';
  }
  return null;
}

/** `_unlink_check` (myinvois_document.py:335-341): active documents cannot be deleted. */
export function documentDeletable(state?: MyInvoisState | null): boolean {
  return !(state === 'in_progress' || state === 'valid' || state === 'rejected');
}

/** `button_request_update` guard (myinvois_document_status_update_wizard.py:26-31). */
export function statusUpdateReasonError(reason?: string | null): string | null {
  return reason && reason.trim() ? null : 'You must provide a reason for updating the document.';
}

export interface StatusUpdateCheck {
  readonly ok: boolean;
  readonly message?: string;
}

/**
 * `_myinvois_check_can_update_status` (myinvois_document.py:1243-1258): a
 * document can only be updated for 72h after validation and only from the
 * valid or rejected states. Returns Odoo's raised message instead of raising.
 */
export function checkCanUpdateStatus(input: {
  readonly validationTime?: Date | null;
  readonly now: Date;
  readonly state?: MyInvoisState | null;
}): StatusUpdateCheck {
  if (!input.validationTime) {
    return { ok: true };
  }
  const threeDays = 3 * 24 * 60 * 60 * 1000;
  if (input.now.getTime() - input.validationTime.getTime() >= threeDays) {
    return {
      ok: false,
      message:
        'It has been more than 72h since the document validation, you can no longer cancel it.\nInstead, you should issue a debit or credit note.',
    };
  }
  if (input.state !== 'valid' && input.state !== 'rejected') {
    return {
      ok: false,
      message: 'You can only change the state of a document in the valid or rejected states.',
    };
  }
  return { ok: true };
}

export interface SubmissionDocumentUpdate {
  readonly myinvoisExternalUuid?: string | null;
  readonly myinvoisSubmissionUid: string;
  readonly myinvoisState: 'in_progress' | 'invalid';
  readonly myinvoisErrorDocumentHash?: string | null;
  readonly myinvoisRetryAt?: string | null;
}

/**
 * The per-document write plan of `_myinvois_submit_documents`
 * (myinvois_document.py:1001-1032): success means in-progress with the uuid;
 * a failure is invalid and keeps the hash/retry values when the proxy sends
 * them back (a resubmitted hash keeps the previous ones).
 */
export function submissionDocumentUpdate(input: {
  readonly success: boolean;
  readonly uuid?: string | null;
  readonly submissionUid: string;
  readonly errorDocumentHash?: string | null;
  readonly retryAt?: string | null;
}): SubmissionDocumentUpdate {
  const update: SubmissionDocumentUpdate = {
    myinvoisExternalUuid: input.uuid,
    myinvoisSubmissionUid: input.submissionUid,
    myinvoisState: input.success ? 'in_progress' : 'invalid',
  };
  if (!input.success && input.errorDocumentHash !== undefined) {
    return {
      ...update,
      myinvoisErrorDocumentHash: input.errorDocumentHash,
      myinvoisRetryAt: input.retryAt ?? undefined,
    };
  }
  return update;
}

/** The retry time push of `_myinvois_submission_statuses_update` (myinvois_document.py:1128-1145). */
export function statusRetryAt(input: {
  readonly now: Date;
  readonly currentState?: MyInvoisState | null;
  readonly newStatus: MyInvoisState;
}): Date | null {
  if (input.currentState === 'valid' || input.newStatus === 'valid') {
    return new Date(input.now.getTime() + 60 * 60 * 1000);
  }
  return null;
}

/** The message selected for a status change (myinvois_document.py:1132-1145). */
export function statusChangeMessage(input: {
  readonly status: MyInvoisState;
  readonly reason?: string | null;
}): string | null {
  if (input.reason) {
    return `The MyInvois platform returned a "${input.status}" status for this document for reason: ${input.reason}`;
  }
  if (input.status === 'invalid') {
    return 'MyInvois did not return a specific reason for the invalidation. Please check the MyInvois portal for the exact reason.';
  }
  return null;
}

/**
 * `_myinvois_set_state` cancellation branch (myinvois_document.py:1322-1347):
 * invalid or cancelled documents cancel their invoices.
 */
export function stateCancelsInvoices(state: MyInvoisState): boolean {
  return CANCELLED_STATES.has(state);
}

/**
 * `_myinvois_set_validation_fields` (myinvois_document.py:1349-1360): only a
 * valid document stores the date and the long id. Odoo removes the timezone
 * info without converting, assuming the API value is UTC; the rewrite does the
 * same and returns the naive UTC string.
 */
export function parseValidationFields(input: {
  readonly state?: MyInvoisState | null;
  readonly validDatetime?: string | null;
  readonly longId?: string | null;
}): { readonly validationTime: string; readonly documentLongId: string | null } | null {
  if (input.state !== 'valid' || !input.validDatetime) {
    return null;
  }
  return {
    validationTime: stripTimezone(input.validDatetime),
    documentLongId: input.longId ?? null,
  };
}

/** Drops the timezone suffix of an ISO datetime exactly like `.replace(tzinfo=None)`. */
export function stripTimezone(value: string): string {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/);
  return match ? `${match[1]} ${match[2]}` : value;
}

/**
 * The cron domain predicate of `_myinvois_statuses_update_cron`
 * (myinvois_document.py:1398-1424): in-progress or unset documents always
 * qualify; valid documents qualify for 74h after validation while their retry
 * time is unset or past.
 */
export function isDueForStatusUpdate(input: {
  readonly state?: MyInvoisState | null;
  readonly validationTime?: Date | null;
  readonly retryAt?: Date | null;
  readonly now: Date;
  readonly thresholdHours?: number;
}): boolean {
  if (input.state === 'in_progress' || !input.state) {
    return true;
  }
  const threshold = input.thresholdHours ?? 74;
  const thresholdDate = new Date(input.now.getTime() - threshold * 60 * 60 * 1000);
  if (input.state !== 'valid' || !input.validationTime || input.validationTime <= thresholdDate) {
    return false;
  }
  return !input.retryAt || input.retryAt <= input.now;
}

/** `split_every` batches used for submissions (myinvois_document.py:997-999). */
export function submissionBatches<T>(records: readonly T[], maxSize = SUBMISSION_MAX_SIZE): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < records.length; index += maxSize) {
    batches.push(records.slice(index, index + maxSize));
  }
  return batches;
}

/** `_myinvois_is_debit_sequence_used` (myinvois_document.py:1459-1461). */
export function isDebitSequenceUsed(input: {
  readonly debitNotesUsed: boolean;
  readonly journalDebitSequence: boolean;
}): boolean {
  return input.debitNotesUsed && input.journalDebitSequence;
}
