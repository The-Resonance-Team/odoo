// FBR / IAP response decisions.
// Source: odoo-old/addons/l10n_pk_edi/models/iap_account.py and
// odoo-old/addons/l10n_pk_edi/models/account_move.py at Odoo 20 commit 67611077d3ee.
// The JSON-RPC call is out of scope: a response is passed in and the parsed
// decision, the error payload or the message HTML is returned.

import { PK_IAP_ERROR_MESSAGES } from './selections';
import { pyStr, pyTruthy } from './py';

export interface PkFbrInvoiceStatus {
  readonly itemSNo?: string | number | null;
  readonly error?: string | null;
}

export interface PkFbrValidationResponse {
  readonly status?: string | null;
  readonly error?: string | null;
  readonly errorCode?: string | null;
  readonly invoiceStatuses?: readonly PkFbrInvoiceStatus[] | null;
}

export interface PkFbrError {
  readonly code?: string | number | null;
  readonly message?: string | null;
  readonly fault?: { readonly description?: string | null } | null;
  readonly validationResponse?: PkFbrValidationResponse | null;
}

/** The response keys this addon reads; other IAP payload keys are ignored. */
export interface PkFbrResponse {
  readonly error?: PkFbrError | string | null;
  readonly validationResponse?: PkFbrValidationResponse | null;
  readonly invoiceNumber?: string | null;
}

export interface PkErrorResponse {
  readonly error: {
    readonly code: string | number;
    readonly message: string;
  };
}

export interface PkParsedResponse {
  readonly status: 'failed';
  readonly errors: readonly string[];
  readonly errorResponse: PkErrorResponse;
}

/**
 * _l10n_pk_edi_compose_error_response (models/iap_account.py:28-40): the
 * standardized `{'error': {'code', 'message'}}` payload. The code is kept as
 * given; the message is stringified.
 */
export function composePkErrorResponse(
  errorCode: string | number,
  message: string,
): PkErrorResponse {
  return { error: { code: errorCode, message: String(message) } };
}

/**
 * _l10n_pk_edi_parse_response (models/iap_account.py:42-89): null when FBR
 * accepted the invoice, otherwise status 'failed' with the error strings and
 * the composed error response. A transport/server error prefers the FBR
 * validation detail (including each rejected line) and falls back to the fault
 * description, then the error message. A business validation error collects its
 * error code, its error and each invoice status error, with a fixed message when
 * FBR gave none.
 */
export function parsePkResponse(response: PkFbrResponse): PkParsedResponse | null {
  const rawError = response.error;
  if (pyTruthy(rawError)) {
    // _l10n_pk_connect_to_server normalizes a non-dict error to {'message': str}.
    const error: PkFbrError =
      typeof rawError === 'string' ? { message: rawError } : (rawError as PkFbrError);
    const errors: string[] = [];
    const validationRes = error.validationResponse;
    if (pyTruthy(validationRes) && validationRes && validationRes.status === 'Invalid') {
      if (pyTruthy(validationRes.error)) {
        errors.push(validationRes.error!);
      }
      for (const item of validationRes.invoiceStatuses || []) {
        if (pyTruthy(item.error)) {
          errors.push(`Line ${pyStr(item.itemSNo)} ${item.error}`);
        }
      }
    }
    if (errors.length === 0) {
      const fault = error.fault;
      const description = pyTruthy(fault) && fault ? fault.description : null;
      errors.push(description || error.message || '');
    }
    return {
      status: 'failed',
      errors,
      errorResponse: composePkErrorResponse(error.code || 'SERVER_ERROR', errors.join('\n')),
    };
  }

  const validation = response.validationResponse;
  if (!pyTruthy(validation) || validation?.status === 'Valid') {
    return null;
  }
  const errors: string[] = [];
  if (pyTruthy(validation?.errorCode) || pyTruthy(validation?.error)) {
    errors.push(validation?.error || validation?.errorCode || '');
  }
  for (const invoiceStatus of validation?.invoiceStatuses || []) {
    if (pyTruthy(invoiceStatus.error)) {
      errors.push(invoiceStatus.error!);
    }
  }
  if (errors.length === 0) {
    errors.push('The FBR service rejected the invoice without giving a reason.');
  }
  return {
    status: 'failed',
    errors,
    errorResponse: composePkErrorResponse('VALIDATION_ERROR', errors.join('\n')),
  };
}

/**
 * markupsafe escaping as used by the chatter body: & < > ' " become entities.
 * The five replacements are independent of each other's output here because
 * '&' is replaced first, exactly like markupsafe's _escape_inner.
 */
export function escapePkHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('>', '&gt;')
    .replaceAll('<', '&lt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

/**
 * The chatter body of _l10n_pk_edi_handle_response (models/account_move.py:334-346):
 * each error as an escaped '- ' bullet, joined by '<br/>' inside a
 * text-danger span.
 */
export function pkResponseMessage(errors: readonly string[]): string {
  const body = errors.map((error) => `- ${escapePkHtml(error)}`).join('<br/>');
  return `<span class="text-danger">${body}</span>`;
}

export interface PkResponseOutcome {
  readonly status: 'failed';
  readonly message: string;
  readonly errorResponse: PkErrorResponse;
}

/**
 * _l10n_pk_edi_handle_response, pure half (models/account_move.py:334-346):
 * a failed parse writes the status, posts the message and returns the error
 * response; a success returns null and changes nothing. The writes and the
 * post are the caller's.
 */
export function pkResponseOutcome(parsed: PkParsedResponse | null): PkResponseOutcome | null {
  if (!parsed) {
    return null;
  }
  return {
    status: parsed.status,
    message: pkResponseMessage(parsed.errors),
    errorResponse: parsed.errorResponse,
  };
}

/**
 * The error code _l10n_pk_connect_to_server reads (models/iap_account.py:118-119):
 * a non-dict raw error becomes its message, then `code or message`.
 */
export function iapErrorCode(rawError: PkFbrError | string | null | undefined): string {
  const error = typeof rawError === 'string' ? { message: rawError } : (rawError ?? {});
  return String(error.code || error.message || '');
}

/**
 * The IAP_ERROR_MESSAGE branch (models/iap_account.py:14-21 and :119-125): a
 * known code becomes an error response with the uppercased code and the mapped
 * message; an unknown code leaves the original result untouched (null here).
 */
export function mapIapError(
  rawError: PkFbrError | string | null | undefined,
): PkErrorResponse | null {
  const code = iapErrorCode(rawError);
  const message = PK_IAP_ERROR_MESSAGES[code];
  return message === undefined ? null : composePkErrorResponse(code.toUpperCase(), message);
}

export interface PkSendErrorPayload {
  readonly errorTitle: string;
  readonly errors: string[];
}

/**
 * _call_web_service_before_invoice_pdf_render error half
 * (models/account_move_send.py:63-70): the non-empty stripped lines of the
 * error message, under a fixed title.
 */
export function pkSendErrorPayload(errorResponse: PkErrorResponse): PkSendErrorPayload {
  return {
    errorTitle: 'Error while sending e-invoice to government:',
    errors: errorResponse.error.message
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line),
  };
}
