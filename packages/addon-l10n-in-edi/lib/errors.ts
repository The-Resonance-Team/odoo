// Pure port of the e-invoice error handling.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:224-357,
// 359-437, 789-848 and odoo-old/addons/l10n_in/models/account_invoice.py:
// 595-602 (Odoo 20 @ 67611077d3ee).
import type { EdiApiError, EdiApiResponse, EdiIrnPayload } from './types';

/** Error codes the e-invoice client treats specially. */
export const EDI_ERROR_CODES = {
  /** Duplicate IRN: the invoice might already be registered. */
  duplicateIrn: '2150',
  /** Invalid token: authenticate again and retry once. */
  invalidToken: '1005',
  /** Already cancelled on the government portal. */
  alreadyCancelled: '9999',
  /** Not enough IAP credits. */
  noCredit: 'no-credit',
  /** Connection error, retryable warning. */
  connection: '404',
  /** Timeout, retryable warning. */
  timeout: 'timeout',
} as const;

/** Python's `str` of a null value, which error formatting joins. */
function pythonString(value: string | null): string {
  return value === null ? 'None' : value;
}

/** Whether any error carries the code. */
export function hasErrorCode(errors: readonly EdiApiError[], code: string): boolean {
  return errors.some((error) => error.code === code);
}

/**
 * `Markup("<br/>").join(["[%s] %s" % (e.get("code"), e.get("message")) ...])`
 * (account_move.py:296-298, 418-420): the government errors as one HTML line
 * per error.
 */
export function formatErrors(errors: readonly EdiApiError[]): string {
  return errors
    .map((error) => `[${pythonString(error.code)}] ${pythonString(error.message)}`)
    .join('<br/>');
}

export interface SendErrorPlan {
  /** The formatted message Odoo stores in the error field. */
  readonly message: string;
  /** The `messages` list of the returned error dict. */
  readonly messages: readonly string[];
  /** `is_warning`: a 404/timeout error may be retried. */
  readonly retry: boolean;
  /** Odoo replaces the message with the IAP buy-credits one. */
  readonly noCredit: boolean;
}

/**
 * The error branch of `_l10n_in_edi_send_invoice` (account_move.py:296-317):
 * format, flag the retryable warning codes and the no-credit case.
 */
export function planSendError(errors: readonly EdiApiError[]): SendErrorPlan {
  const message = formatErrors(errors);
  return {
    message,
    messages: [message],
    retry:
      hasErrorCode(errors, EDI_ERROR_CODES.connection) ||
      hasErrorCode(errors, EDI_ERROR_CODES.timeout),
    noCredit: hasErrorCode(errors, EDI_ERROR_CODES.noCredit),
  };
}

/** `if '2150' in error_codes` (account_move.py:245): ask the portal for the existing IRN. */
export function shouldRefetchIrn(errors: readonly EdiApiError[]): boolean {
  return hasErrorCode(errors, EDI_ERROR_CODES.duplicateIrn);
}

/**
 * The mismatch check after `getirnbydocdetails` (account_move.py:262-291):
 * the buyer GSTIN must match and the total invoice value must sit strictly
 * within one unit of the expected value (the government tolerance).
 *
 * Odoo compares the decoded `Gstin` with the generated `GSTIN` and both
 * `TotInvVal` values. Missing decoded keys raise KeyError in Odoo; the port
 * treats them as a mismatch, which is the same fail-closed outcome.
 */
export function checkDuplicateIrnMismatch(input: {
  readonly decoded: EdiIrnPayload;
  readonly generated: EdiIrnPayload;
}): EdiApiError[] {
  const receivedGstin = input.decoded.BuyerDtls.Gstin;
  const expectedGstin = input.generated.BuyerDtls.GSTIN;
  const receivedTotal = input.decoded.ValDtls.TotInvVal;
  const expectedTotal = input.generated.ValDtls.TotInvVal;
  const withinTolerance =
    expectedTotal !== undefined &&
    receivedTotal !== undefined &&
    expectedTotal - 1 < receivedTotal &&
    receivedTotal < expectedTotal + 1;
  if (receivedGstin !== expectedGstin || !withinTolerance) {
    return [
      {
        code: EDI_ERROR_CODES.duplicateIrn,
        message:
          'Duplicate IRN found for this invoice, but the buyer details or invoice values do not match.',
      },
    ];
  }
  return [];
}

export interface CancelResponsePlan {
  /** Odoo reaches the success branch (`"error" not in response`). */
  readonly proceed: boolean;
  /** Code 9999: the portal says it was cancelled already. */
  readonly alreadyCancelled: boolean;
  /** No IAP credits: Odoo stops and shows the buy-credits message. */
  readonly noCredit: boolean;
  /** The formatted remaining errors, stored in the error field. */
  readonly errorMessage: string | null;
}

/**
 * The response branch of `_l10n_in_edi_cancel_invoice`
 * (account_move.py:382-424): 9999 turns the response into a success (with an
 * explanatory message), no-credit stops, other errors are formatted, and the
 * success path runs only when the response has no `error` key.
 */
export function cancelResponsePlan(response: EdiApiResponse): CancelResponsePlan {
  const errors = response.error ?? [];
  const codes = errors.map((error) => error.code);
  const alreadyCancelled = codes.includes(EDI_ERROR_CODES.alreadyCancelled);
  if (codes.includes(EDI_ERROR_CODES.noCredit)) {
    return { proceed: false, alreadyCancelled, noCredit: true, errorMessage: null };
  }
  const remaining = alreadyCancelled ? [] : errors;
  return {
    proceed: alreadyCancelled || response.error === undefined,
    alreadyCancelled,
    noCredit: false,
    errorMessage: remaining.length ? formatErrors(remaining) : null,
  };
}

/**
 * `_l10n_in_edi_get_iap_buy_credits_message` (l10n_in account_invoice.py:
 * 595-602): the HTML message Odoo shows when the IAP account has no credits.
 */
export function iapBuyCreditsMessage(url: string): string {
  return `<p><b>You have insufficient credits to send this document!</b></p><p>Please buy more credits and retry:  <a href="${url}">Buy Credits</a></p>`;
}

/**
 * The missing-token response (account_move.py:796-806): no GSTIN or no
 * verified API credentials.
 */
export function missingTokenErrors(): EdiApiError[] {
  return [
    {
      code: '0',
      message: 'Ensure GST Number set on company setting and API are Verified.',
    },
  ];
}

/**
 * The connection-error response (account_move.py:826-836, res_company.py:
 * 62-71): the online service could not be reached.
 */
export function connectionErrors(): EdiApiError[] {
  return [
    {
      code: EDI_ERROR_CODES.connection,
      message:
        'Unable to connect to the online E-invoice service.The web service may be temporary down. Please try again in a moment.',
    },
  ];
}
