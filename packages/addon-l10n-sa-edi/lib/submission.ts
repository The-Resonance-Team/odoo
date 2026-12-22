// Pure ZATCA document state and submission decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/l10n_sa_edi_document.py
//   L10N_SA_DOCUMENT_STATES        :14-20
//   _compute_content              :58-63
//   _l10n_sa_assert_clearance_status :163-173
//   _l10n_sa_postprocess_einvoice_submission :254-263
//   _l10n_sa_handle_submission_error         :344-378
//   _l10n_sa_handle_submission_success       :380-436
//   _l10n_sa_post_zatca_edi                  :438-470
//   _l10n_sa_is_in_chain                    :472-478
// and odoo-old/addons/l10n_sa_edi/models/account_move.py
//   _l10n_sa_is_phase_2_applicable :36-39
//   _compute_show_reset_to_draft_button :169-180
//   button_draft :188-212
//   _is_l10n_sa_eligibile_invoice :232-234
//   _l10n_sa_is_legal :236-244
//   _prepare_tax_lines_for_taxes_computation :260-267
// and odoo-old/addons/l10n_sa_edi/models/account_move_send.py:32-37
// and odoo-old/addons/l10n_sa_edi/models/zatca_mixin.py:19-28

export const L10N_SA_DOCUMENT_STATES = [
  { value: 'to_send', label: 'To Send' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'warning', label: 'Accepted (warning(s))' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'unknown', label: 'Unknown' },
] as const;

export type ZatcaDocumentState = (typeof L10N_SA_DOCUMENT_STATES)[number]['value'];

export interface ZatcaValidationMessage {
  readonly code: string;
  readonly message: string;
}

export interface ZatcaResponse {
  readonly error?: string;
  readonly rejected?: boolean;
  readonly excepted?: boolean;
  readonly blockingLevel?: 'warning' | 'error';
  readonly statusCode?: number;
  readonly validationResults?: {
    readonly warningMessages?: readonly ZatcaValidationMessage[];
    readonly errorMessages?: readonly ZatcaValidationMessage[];
  };
  readonly clearedInvoice?: string;
  readonly clearanceStatus?: string;
  readonly reportingStatus?: string;
}

/** _l10n_sa_is_in_chain (l10n_sa_edi_document.py:472-478): all records accepted or warned; empty is true like Python all(). */
export function isInChain(states: readonly string[]): boolean {
  return states.every((state) => state === 'accepted' || state === 'warning');
}

export type ClearanceCheck =
  | { readonly ok: true; readonly response: ZatcaResponse }
  | {
      readonly ok: false;
      readonly error: string;
      readonly blockingLevel: 'error';
      readonly response: ZatcaResponse;
    };

/**
 * _l10n_sa_assert_clearance_status (l10n_sa_edi_document.py:163-173):
 * simplified invoices are reported and must be REPORTED, others are cleared
 * and must be CLEARED. Odoo interpolates the Python dict; JSON stands in here.
 */
export function assertClearanceStatus(input: {
  readonly invoiceType: string;
  readonly response: ZatcaResponse;
}): ClearanceCheck {
  const { response } = input;
  if (input.invoiceType === 'simplified') {
    if ((response.reportingStatus ?? '') !== 'REPORTED') {
      return {
        ok: false,
        error: `Invoice could not be reported:\n${JSON.stringify(response)}`,
        blockingLevel: 'error',
        response,
      };
    }
    return { ok: true, response };
  }
  if ((response.clearanceStatus ?? '') !== 'CLEARED') {
    return {
      ok: false,
      error: `Invoice could not be cleared:\n${JSON.stringify(response)}`,
      blockingLevel: 'error',
      response,
    };
  }
  return { ok: true, response };
}

export type PostprocessedSubmission =
  | { readonly source: 'signed'; readonly xml: string }
  | { readonly source: 'cleared'; readonly xml: string };

/**
 * _l10n_sa_postprocess_einvoice_submission (l10n_sa_edi_document.py:254-263):
 * a simplified invoice returns no signed XML, so the submitted content is
 * kept; a standard invoice uses ZATCA's base64 `clearedInvoice`.
 */
export function postprocessSubmission(input: {
  readonly invoiceType: string;
  readonly signedXml: string;
  readonly response: ZatcaResponse;
}): PostprocessedSubmission {
  if (input.invoiceType === 'simplified') {
    return { source: 'signed', xml: input.signedXml };
  }
  return {
    source: 'cleared',
    xml: Buffer.from(input.response.clearedInvoice ?? '', 'base64').toString(),
  };
}

export interface SubmissionErrorOutcome {
  readonly kind: 'error';
  readonly state: ZatcaDocumentState;
  /** Odoo resets the chain index (rejected, or a fresh local error). */
  readonly clearsChainIndex: boolean;
  /** Store the signed XML on the document when it has none (timeout). */
  readonly savesDocumentAttachment: boolean;
  /** Attach the rejected XML to the log only. */
  readonly savesRejectedAttachment: boolean;
  readonly updatesLatestSubmissionHash: boolean;
  readonly title: string;
  readonly subtitle: string;
}

/**
 * _l10n_sa_handle_submission_error (l10n_sa_edi_document.py:344-378): a
 * timeout is unknown (keep the sent XML and hash for idempotent resubmission),
 * an explicit rejection is rejected, anything else returns to to_send unless
 * it was already unknown.
 */
export function submissionErrorOutcome(input: {
  readonly response: ZatcaResponse;
  readonly currentState: ZatcaDocumentState;
  readonly hasAttachment: boolean;
}): SubmissionErrorOutcome {
  const { response, currentState } = input;
  if (response.excepted) {
    return {
      kind: 'error',
      state: 'unknown',
      clearsChainIndex: false,
      savesDocumentAttachment: !input.hasAttachment,
      savesRejectedAttachment: false,
      updatesLatestSubmissionHash: !input.hasAttachment,
      title: 'Warning: Unable to Retrieve a Response from ZATCA',
      subtitle: 'Please check the details below:',
    };
  }
  if (response.rejected) {
    return {
      kind: 'error',
      state: 'rejected',
      clearsChainIndex: true,
      savesDocumentAttachment: false,
      savesRejectedAttachment: true,
      updatesLatestSubmissionHash: true,
      title: 'Error: Invoice rejected by ZATCA',
      subtitle: 'Please check the details below and retry after addressing them:',
    };
  }
  const staysUnknown = currentState === 'unknown';
  return {
    kind: 'error',
    state: staysUnknown ? 'unknown' : 'to_send',
    clearsChainIndex: !staysUnknown,
    savesDocumentAttachment: false,
    savesRejectedAttachment: false,
    updatesLatestSubmissionHash: false,
    title: 'Error: Something went wrong when sending to ZATCA',
    subtitle: 'Please check the details below and retry after addressing them:',
  };
}

export type SubmissionSuccessMessage =
  | {
      readonly kind: 'already-reported';
      readonly statusCode?: number;
      readonly errorMessages: readonly ZatcaValidationMessage[];
    }
  | {
      readonly kind: 'accepted-with-warnings';
      readonly statusCode?: number;
      readonly warningMessages: readonly ZatcaValidationMessage[];
    }
  | { readonly kind: 'accepted' };

export interface SubmissionSuccessOutcome {
  readonly kind: 'success';
  readonly state: ZatcaDocumentState;
  readonly message: SubmissionSuccessMessage;
  readonly updatesLatestSubmissionHash: boolean;
  readonly attachmentXml: string;
}

/**
 * _l10n_sa_handle_submission_success (l10n_sa_edi_document.py:380-436): a 409
 * means already reported (warning), validation warnings keep a warning state,
 * otherwise the document is accepted. The hash is not updated when retrying an
 * unknown submission, since that XML was already hashed.
 */
export function submissionSuccessOutcome(input: {
  readonly invoiceType: string;
  readonly response: ZatcaResponse;
  readonly submittedXml: string;
  readonly currentState: ZatcaDocumentState;
}): SubmissionSuccessOutcome {
  const { response } = input;
  const isUnknownRetry = input.currentState === 'unknown';
  let state: ZatcaDocumentState;
  let message: SubmissionSuccessMessage;
  const warningMessages = response.validationResults?.warningMessages ?? [];
  if (response.statusCode === 409) {
    state = 'warning';
    message = {
      kind: 'already-reported',
      statusCode: response.statusCode,
      errorMessages: response.validationResults?.errorMessages ?? [],
    };
  } else if (warningMessages.length) {
    state = 'warning';
    message = {
      kind: 'accepted-with-warnings',
      statusCode: response.statusCode,
      warningMessages,
    };
  } else {
    state = 'accepted';
    message = { kind: 'accepted' };
  }
  return {
    kind: 'success',
    state,
    message,
    updatesLatestSubmissionHash: !isUnknownRetry,
    attachmentXml: postprocessSubmission({
      invoiceType: input.invoiceType,
      signedXml: input.submittedXml,
      response,
    }).xml,
  };
}

export interface JsonErrorOutcome {
  readonly error: string;
  readonly rejected: boolean;
  readonly response: string;
  readonly blockingLevel: 'warning' | 'error';
  readonly statusCode?: number;
}

/**
 * The `json_errors` branch of _l10n_sa_submit_einvoice
 * (l10n_sa_edi_document.py:229-252): warning messages keep a warning, any
 * error message makes the submission rejected and blocking.
 */
export function submissionJsonErrorOutcome(input: {
  readonly jsonErrors: {
    readonly status_code?: number;
    readonly validationResults?: {
      readonly warningMessages?: readonly ZatcaValidationMessage[];
      readonly errorMessages?: readonly ZatcaValidationMessage[];
    };
  };
  readonly signedXml: string;
}): JsonErrorOutcome {
  const statusCode = input.jsonErrors.status_code;
  let error = statusCode ? `<b>[${statusCode}] </b>` : '';
  let isWarning = true;
  for (const message of input.jsonErrors.validationResults?.warningMessages ?? []) {
    error += `<b>${message.code}</b> : ${message.message} <br/>`;
  }
  for (const message of input.jsonErrors.validationResults?.errorMessages ?? []) {
    isWarning = false;
    error += `<b>${message.code}</b> : ${message.message} <br/>`;
  }
  return {
    error,
    rejected: !isWarning,
    response: input.signedXml,
    blockingLevel: isWarning ? 'warning' : 'error',
    statusCode,
  };
}

/** _l10n_sa_post_zatca_edi (l10n_sa_edi_document.py:438-470): an unknown document resends its stored XML unchanged. */
export function postZatcaEdiPlan(
  state: ZatcaDocumentState,
): { readonly kind: 'resubmit' } | { readonly kind: 'fresh' } {
  return state === 'unknown' ? { kind: 'resubmit' } : { kind: 'fresh' };
}
