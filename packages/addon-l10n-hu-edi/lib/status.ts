// Pure port of the NAV status decisions of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/models/account_move.py:515-578 upload results,
// :593-626 query errors and :628-740 transaction-result processing).
// Odoo writes the values onto the move and may cancel the chain; here the
// decision is returned and the caller applies it.

export interface HuEdiMessages {
  readonly errorTitle: string;
  readonly errors: readonly string[];
  readonly blockingLevel?: 'error' | 'warning';
}

export interface HuProcessingMessage {
  readonly validation_result_code?: string | null;
  readonly validation_error_code?: string | null;
  readonly message?: string | null;
}

export interface HuProcessingResult {
  readonly index?: string | null;
  readonly invoice_status: string;
  readonly business_validation_messages?: readonly HuProcessingMessage[];
  readonly technical_validation_messages?: readonly HuProcessingMessage[];
}

export type HuAnnulmentStatus =
  | 'NOT_VERIFIABLE'
  | 'VERIFICATION_PENDING'
  | 'VERIFICATION_DONE'
  | 'VERIFICATION_REJECTED'
  | null
  | undefined;

export interface HuTransactionOutcome {
  readonly state: string;
  readonly messages: HuEdiMessages;
  /** Odoo writes 0 when the invoice or its chain is cancelled or rejected. */
  readonly chainIndex?: number;
  /** Odoo cancels the accounting move(s) after an approved annulment. */
  readonly cancelMove?: boolean;
  /** `self` for a modification invoice, the whole chain for a base invoice. */
  readonly cancelScope?: 'self' | 'chain';
}

/** get_errors_from_processing_result (account_move.py:629-634). */
export function errorsFromProcessingResult(result: HuProcessingResult): string[] {
  return [
    ...(result.business_validation_messages ?? []),
    ...(result.technical_validation_messages ?? []),
  ].map(
    (message) =>
      `(${message.validation_result_code ?? ''}) ${message.validation_error_code ?? ''}: ${message.message ?? ''}`,
  );
}

function hasValidationMessages(result: HuProcessingResult): boolean {
  return Boolean(
    (result.business_validation_messages?.length ?? 0) ||
    (result.technical_validation_messages?.length ?? 0),
  );
}

export interface HuTransactionResultInput {
  readonly ediState?: string | null;
  readonly processingResult: HuProcessingResult;
  readonly annulmentStatus?: HuAnnulmentStatus;
  /** `self.reversed_entry_id or self.debit_origin_id`: a modification invoice. */
  readonly isModification?: boolean;
}

/**
 * _l10n_hu_edi_process_query_transaction_result (account_move.py:628-740):
 * the state and message Odoo writes for one NAV processing result, or null
 * when no branch applies.
 */
export function processTransactionResult(
  input: HuTransactionResultInput,
): HuTransactionOutcome | null {
  const { ediState, processingResult, annulmentStatus } = input;
  const errors = errorsFromProcessingResult(processingResult);
  const state = ediState ?? null;

  if (['RECEIVED', 'PROCESSING', 'SAVED'].includes(processingResult.invoice_status)) {
    if (state === 'sent' || state === 'send_timeout') {
      return {
        state: 'sent',
        messages: {
          errorTitle: 'The invoice was received by the NAV, but has not been confirmed yet.',
          errors,
          blockingLevel: 'warning',
        },
      };
    }
    if (state === 'cancel_sent' || state === 'cancel_timeout') {
      return {
        state: 'cancel_sent',
        messages: {
          errorTitle:
            'The annulment request was received by the NAV, but has not been confirmed yet.',
          errors,
          blockingLevel: 'warning',
        },
      };
    }
    return null;
  }

  if (processingResult.invoice_status === 'DONE') {
    if (state === 'sent' || state === 'send_timeout') {
      if (!hasValidationMessages(processingResult)) {
        return {
          state: 'confirmed',
          messages: { errorTitle: 'The invoice was successfully accepted by the NAV.', errors },
        };
      }
      return {
        state: 'confirmed_warning',
        messages: {
          errorTitle:
            'The invoice was accepted by the NAV, but warnings were reported. To reverse, create a credit note / debit note.',
          errors,
          blockingLevel: 'warning',
        },
      };
    }
    if (state === 'cancel_sent' || state === 'cancel_timeout' || state === 'cancel_pending') {
      switch (annulmentStatus) {
        case 'NOT_VERIFIABLE':
          return {
            state: 'confirmed_warning',
            messages: {
              errorTitle: 'The annulment request was rejected by NAV.',
              errors,
              blockingLevel: 'error',
            },
          };
        case 'VERIFICATION_PENDING':
          return {
            state: 'cancel_pending',
            messages: {
              errorTitle:
                'The annulment request is pending, please confirm it on the OnlineSzámla portal.',
              errors,
              blockingLevel: 'warning',
            },
          };
        case 'VERIFICATION_DONE':
          return {
            state: 'cancelled',
            chainIndex: 0,
            messages: {
              errorTitle:
                'The annulment request has been approved by the user on the OnlineSzámla portal.',
              errors,
            },
            cancelMove: true,
            cancelScope: input.isModification ? 'self' : 'chain',
          };
        case 'VERIFICATION_REJECTED':
          return {
            state: 'confirmed_warning',
            messages: {
              errorTitle:
                'The annulment request was rejected by the user on the OnlineSzámla portal.',
              errors,
              blockingLevel: 'error',
            },
          };
        default:
          return null;
      }
    }
    return null;
  }

  if (processingResult.invoice_status === 'ABORTED') {
    if (state === 'sent' || state === 'send_timeout') {
      return {
        state: 'rejected',
        chainIndex: 0,
        messages: {
          errorTitle: 'The invoice was rejected by the NAV.',
          errors,
          blockingLevel: 'error',
        },
      };
    }
    if (state === 'cancel_sent' || state === 'cancel_timeout' || state === 'cancel_pending') {
      return {
        state: 'confirmed_warning',
        messages: {
          errorTitle: 'The cancellation request could not be performed.',
          errors,
          blockingLevel: 'error',
        },
      };
    }
  }

  return null;
}

/**
 * _l10n_hu_edi_upload_single_batch (account_move.py:515-578): the write for a
 * failed token exchange or invoice upload. `code` is the connection error
 * code (`timeout` distinguishes a timeout).
 */
export function uploadFailureOutcome(
  code: string | null | undefined,
  errors: readonly string[],
): HuTransactionOutcome {
  if (code === 'timeout') {
    return {
      state: 'send_timeout',
      messages: {
        errorTitle:
          'Invoice submission timed out. Please wait at least 6 minutes, then update the status.',
        errors,
        blockingLevel: 'warning',
      },
    };
  }
  return {
    state: 'rejected',
    chainIndex: 0,
    messages: { errorTitle: 'Invoice submission failed.', errors, blockingLevel: 'error' },
  };
}

/** The success write of _l10n_hu_edi_upload_single_batch (account_move.py:567-576). */
export function uploadSuccessOutcome(): HuTransactionOutcome {
  return {
    state: 'sent',
    messages: { errorTitle: 'Invoice submitted, waiting for response.', errors: [] },
  };
}

/** The token-exchange failure messages of account_move.py:517-528. */
export function tokenExchangeFailureMessages(errors: readonly string[]): HuEdiMessages {
  return {
    errorTitle: 'Could not authenticate with NAV. Check your credentials and try again.',
    errors,
    blockingLevel: 'error',
  };
}

/**
 * _l10n_hu_edi_query_status_single_batch error branch (account_move.py:593-626):
 * the warning differs for an invoice and for an annulment request.
 */
export function queryStatusFailureMessages(
  ediState: string | null | undefined,
  errors: readonly string[],
): HuEdiMessages {
  return {
    errorTitle:
      ediState === 'sent'
        ? 'The invoice was sent to the NAV, but there was an error querying its status.'
        : 'The annulment was sent to the NAV, but there was an error querying its status.',
    errors,
    blockingLevel: 'warning',
  };
}
