// Port of the ETA submission state and display decisions.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:59-98,104-171,
// 233-242,725-782,812-838 and models/eta_submission.py:15-64.

export interface EtaSubmissionLike {
  readonly state: string;
  readonly etaDocumentUuid?: string | null;
  readonly etaDocumentLongid?: string | null;
}

/** `move.l10n_eg_eta_submission_ids[-1:]` (eta_submission.py:27-30, account_move.py:69-86). */
export function etaLastSubmission<T>(submissions: readonly T[]): T | null {
  return submissions.length > 0 ? submissions[submissions.length - 1] : null;
}

/**
 * `_compute_l10n_eg_edi_submission_values` (account_move.py:75-81): the last
 * submission's state, else 'to_send' for a posted move and false otherwise.
 */
export function etaSubmissionState(
  lastSubmissionState: string | null | undefined,
  moveState: string,
): string | null {
  if (lastSubmissionState) return lastSubmissionState;
  return moveState === 'posted' ? 'to_send' : null;
}

export interface EtaResetToDraftInput {
  readonly countryCode: string | null | undefined;
  readonly state: string;
  readonly apiMode: string | null | undefined;
  readonly hasSubmissions: boolean;
  readonly submissionState: string | null | undefined;
}

/**
 * `_compute_show_reset_to_draft_button` (account_move.py:88-98): a posted
 * Egyptian invoice already sent in production cannot be reset, unless ETA
 * rejected it.
 */
export function etaHideResetToDraftButton(input: EtaResetToDraftInput): boolean {
  return (
    input.countryCode === 'EG' &&
    input.state === 'posted' &&
    input.apiMode === 'production' &&
    input.hasSubmissions &&
    input.submissionState !== 'rejected'
  );
}

export interface EtaQrCodeInput {
  readonly uuid: string | null | undefined;
  readonly longId: string | null | undefined;
  readonly apiMode: string | null | undefined;
  readonly invoiceDomain: string;
}

/**
 * `_compute_eta_qr_code_str` (account_move.py:59-67): the public share URL,
 * empty in demo mode or before ETA accepted the document.
 */
export function etaQrCodeValue(input: EtaQrCodeInput): string {
  if (!input.uuid || !input.longId || input.apiMode === 'demo') return '';
  return `${input.invoiceDomain}/documents/${input.uuid}/share/${input.longId}`;
}

// Python's urllib.parse.quote_plus, used by werkzeug's url_encode.
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%7E/g, '~')
    .replace(/%20/g, '+');
}

/**
 * `_l10n_eg_eta_qr_code` (account_move.py:233-242): the barcode report URL
 * only once ETA accepted or tested the document, else null.
 */
export function etaBarcodeUrl(
  submissionState: string | null | undefined,
  qrCode: string | null | undefined,
): string | null {
  if (submissionState !== 'test' && submissionState !== 'accepted') return null;
  const params = [
    ['barcode_type', 'QR'],
    ['value', qrCode || ''],
    ['width', '130'],
    ['height', '130'],
    ['quiet', '0'],
  ] as const;
  return `/report/barcode/?${params.map(([key, value]) => `${key}=${quotePlus(value)}`).join('&')}`;
}

export interface EtaSubmissionOutcomeInput {
  /** The accepted/rejected entry of the ETA response. */
  readonly response: {
    readonly uuid?: string;
    readonly longId?: string;
    readonly error?: {
      readonly code?: string;
      readonly message?: string;
      readonly details?: string;
    };
  };
  readonly submissionId: string | null;
  readonly success: boolean;
  readonly apiMode: string | null | undefined;
  readonly invoiceName: string;
}

export interface EtaSubmissionOutcome {
  readonly state: 'accepted' | 'rejected' | 'test';
  readonly message: string;
  readonly etaDocumentUuid?: string;
  readonly etaDocumentLongid?: string;
  readonly etaJsonFilename?: string;
  /** The move's `l10n_eg_edi_submission_state` after the response. */
  readonly moveSubmissionState: 'accepted' | 'rejected' | 'test';
  readonly isSigned?: boolean;
}

/**
 * `_l10n_eg_log_and_update_attachment` values (account_move.py:725-782): a
 * rejected document keeps ETA's code, message and details and unsets the
 * signature; an accepted one is 'test' outside production, with the document
 * UUID, long id and the request/response attachment name.
 */
export function etaSubmissionOutcome(input: EtaSubmissionOutcomeInput): EtaSubmissionOutcome {
  if (!input.success) {
    const error = input.response.error ?? {};
    return {
      state: 'rejected',
      message: `Error: Invoice rejected by ETA\n\n[${error.code ?? ''}] ${error.message ?? ''} ${error.details ?? ''}`,
      moveSubmissionState: 'rejected',
      isSigned: false,
    };
  }
  const state = input.apiMode === 'production' ? 'accepted' : 'test';
  return {
    state,
    message: 'Success: Invoice accepted by ETA.',
    etaDocumentUuid: input.response.uuid,
    etaDocumentLongid: input.response.longId,
    etaJsonFilename: `eta_request_response_json_${input.invoiceName}`,
    moveSubmissionState: state,
  };
}

/** `is_latest` (eta_submission.py:27-30): the submission is the move's last one. */
export function etaIsLatestSubmission(
  submission: unknown,
  submissions: readonly unknown[],
): boolean {
  return submissions.length > 0 && submission === submissions[submissions.length - 1];
}

/**
 * `_set_eta_long_id_from_response_json` (eta_submission.py:53-64): the long id
 * stored in the ETA JSON attachment under response.l10n_eg_long_id.
 */
export function etaLongIdFromResponseJson(content: string | null | undefined): string | null {
  if (!content) return null;
  const parsed = JSON.parse(content) as { response?: { l10n_eg_long_id?: string } };
  return parsed.response?.l10n_eg_long_id ?? null;
}

export interface EtaMoveStateInput {
  readonly countryCode: string | null | undefined;
  readonly state: string;
  readonly submissionState: string | null | undefined;
}

/** The filter shared by the cancel and PDF actions (account_move.py:104-121,123-171). */
export function etaIsAcceptedOrTest(input: EtaMoveStateInput): boolean {
  return (
    input.countryCode === 'EG' &&
    input.state === 'posted' &&
    (input.submissionState === 'accepted' || input.submissionState === 'test')
  );
}

/** `_l10n_eg_edi_cancel_invoices` filter (account_move.py:812-838): no posted check there. */
export function etaIsCancellableOnEta(input: Omit<EtaMoveStateInput, 'state'>): boolean {
  return (
    input.countryCode === 'EG' &&
    (input.submissionState === 'test' || input.submissionState === 'accepted')
  );
}

/** Demo submission id and response (account_move.py:13-19,887-899). */
export const ETA_DUMMY_SUBMISSION_ID = 'TZRKK8MFZ CPSTW9XC YWBMKME10A BC123160 2681697';

export const ETA_INVOICE_DUMMY_RESPONSE = {
  uuid: 'TZRKK8MFZCPSTW9XCYWBMKME11',
  longId: 'TZRKK8MFZ CPSTW9XC YWBMKME10A BC123160 2681697',
} as const;

/**
 * `_l10n_eg_eta_send_invoice` response matching (account_move.py:688-724):
 * the accepted document wins over a rejected one for the same internal id;
 * null when ETA returned neither.
 */
export function etaResponseForInvoice<D extends { readonly internalId?: string }>(
  acceptedDocuments: readonly D[],
  rejectedDocuments: readonly D[],
  invoiceName: string,
): { document: D; success: boolean } | null {
  const accepted = acceptedDocuments.find((doc) => doc.internalId === invoiceName);
  if (accepted) return { document: accepted, success: true };
  const rejected = rejectedDocuments.find((doc) => doc.internalId === invoiceName);
  return rejected ? { document: rejected, success: false } : null;
}

/**
 * `_l10n_eg_log_and_update_attachment` stored document
 * (account_move.py:725-782): the response is merged into the request JSON and
 * written back. Odoo uses `json.dumps` with spaces; this returns
 * `JSON.stringify` output, semantically equal when parsed.
 */
export function etaMergeResponseIntoDocument(content: string, response: unknown): string {
  const document = JSON.parse(content) as Record<string, unknown>;
  document.response = response;
  return JSON.stringify(document);
}

/** `_l10n_eg_edi_process_cancel_invoice` error (account_move.py:840-874). */
export function etaCancelErrorMessage(error: {
  readonly code?: string;
  readonly message?: string;
}): string {
  return `Error occured when trying to cancel invoice: [${error.code ?? ''}] ${error.message ?? ''}`;
}

/** `_action_get_eta_invoice_pdf` demo guard (account_move.py:139-140). */
export function etaPdfFetchError(apiModes: readonly string[]): string | null {
  return apiModes.includes('demo')
    ? "Cannot fetch PDF if the invoice company's ETA API mode is in Demo."
    : null;
}

/** `_compute_eta_long_id` (account_move.py:69-73). */
export function etaInvoiceLongId(submissions: readonly EtaSubmissionLike[]): string | null {
  return etaLastSubmission(submissions)?.etaDocumentLongid ?? null;
}

/** `_compute_l10n_eg_edi_uuid` (account_move.py:83-86). */
export function etaInvoiceUuid(submissions: readonly EtaSubmissionLike[]): string | null {
  return etaLastSubmission(submissions)?.etaDocumentUuid ?? null;
}

/** `button_draft` (account_move.py:100-102): resetting to draft unsets the signature. */
export function etaResetToDraftValues(): { readonly l10n_eg_is_signed: boolean } {
  return { l10n_eg_is_signed: false };
}

/** `ETA_SUBMISSION_STATES` (eta_submission.py:6-11). */
export const ETA_SUBMISSION_STATES = ['accepted', 'rejected', 'test', 'cancel'] as const;

/** `ETA_INVOICE_SUBMISSION_STATES` (account_move.py:12): the submission states plus to_send. */
export const ETA_INVOICE_SUBMISSION_STATES = [...ETA_SUBMISSION_STATES, 'to_send'] as const;

/** The selection labels of both lists, English source strings. */
export const ETA_SUBMISSION_STATE_LABELS: Readonly<Record<string, string>> = {
  accepted: 'Accepted',
  rejected: 'Rejected',
  test: 'Accepted (Test)',
  cancel: 'Cancelled',
  to_send: 'To Send',
};
