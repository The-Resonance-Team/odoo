// Pure ports of the eFaktura request and response handling of Odoo 20
// l10n_rs_edi.
// Source: odoo-old/addons/l10n_rs_edi/models/account_move.py
//   URLs                            :8-9
//   _l10n_rs_edi_send request part  :117-134
//   _l10n_rs_edi_send response part :132-162
//
// The HTTP request itself is out of scope; these functions build what it
// sends and interpret what comes back, including the early-return paths that
// leave the move fields untouched.

export const DEMO_EFAKTURA_URL = 'https://demoefaktura.mfin.gov.rs/api/publicApi/sales-invoice/ubl';
export const EFAKTURA_URL = 'https://efaktura.mfin.gov.rs/api/publicApi/sales-invoice/ubl';

/** The URL selection of account_move.py:127. */
export function efakturaUrl(demoEnv: boolean): string {
  return demoEnv ? DEMO_EFAKTURA_URL : EFAKTURA_URL;
}

export interface EfakturaRequestParams {
  readonly requestId: string;
  readonly sendToCir: 'Yes' | 'No';
}

/** The query parameters of account_move.py:123-126. */
export function efakturaRequestParams(input: {
  readonly requestId: string;
  readonly sendToCir: boolean;
}): EfakturaRequestParams {
  return { requestId: input.requestId, sendToCir: input.sendToCir ? 'Yes' : 'No' };
}

export interface EfakturaHeaders {
  readonly 'Content-Type': 'application/xml';
  readonly ApiKey: string;
}

/** The headers of account_move.py:128-131. */
export function efakturaHeaders(apiKey: string): EfakturaHeaders {
  return { 'Content-Type': 'application/xml', ApiKey: apiKey };
}

export type EfakturaResponseInput =
  | { readonly kind: 'connection-error'; readonly exceptionText: string }
  | {
      readonly kind: 'http-error';
      readonly statusCode: number;
      readonly reason: string;
      readonly bodyText: string;
      /** str() of the requests HTTPError, used when the body is not JSON. */
      readonly httpErrorText: string;
    }
  | {
      readonly kind: 'response';
      readonly bodyText: string;
      /** str() of the JSON decode error; the platform message when omitted. */
      readonly jsonErrorText?: string;
    };

/** The move fields _l10n_rs_edi_send writes after a response (account_move.py:157-161). */
export interface EfakturaMoveValues {
  readonly l10n_rs_edi_state: 'sent' | 'sending_failed';
  readonly l10n_rs_edi_error: string | null;
  readonly l10n_rs_edi_invoice: string | null;
  readonly l10n_rs_edi_purchase_invoice: string | null;
  readonly l10n_rs_edi_sales_invoice: string | null;
}

export interface EfakturaResponseInterpretation {
  /** True on the connection/HTTP error paths, which return before writing the move. */
  readonly returnsEarly: boolean;
  /** The error returned to the caller (null on success). */
  readonly errorMessage: string | null;
  /** The chatter message Odoo posts on the early paths (null otherwise). */
  readonly postMessage: string | null;
  /** The move values written on the non-early paths. */
  readonly moveValues?: EfakturaMoveValues;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseJson(
  text: string,
): { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: Error } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false, error: error as Error };
  }
}

function identifier(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'string' ? value : String(value);
}

/** Python's str() for the values interpolated into translated messages. */
function pythonText(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

/**
 * _l10n_rs_edi_send (account_move.py:132-162) after the HTTP call:
 * - a timeout or connection error returns early with the connection message;
 * - an HTTP error returns early, using ErrorCode/status and Message/reason when
 *   the body is JSON, else the invalid-response message;
 * - a successful response parses the JSON: failure sets state sending_failed
 *   and the error, success sets state sent and copies the invoice ids.
 *
 * Odoo assumes an object JSON body; a non-object body falls back to an empty
 * object here instead of raising AttributeError.
 */
export function interpretEfakturaResponse(
  input: EfakturaResponseInput,
): EfakturaResponseInterpretation {
  if (input.kind === 'connection-error') {
    const errorMessage = `There was a problem with the connection with eFaktura: ${input.exceptionText}`;
    return { returnsEarly: true, errorMessage, postMessage: errorMessage };
  }

  if (input.kind === 'http-error') {
    const parsed = parseJson(input.bodyText);
    let errorMessage: string;
    if (parsed.ok) {
      const errorResponse = asRecord(parsed.value) ?? {};
      // dict.get(key, fallback): the fallback applies only when the key is absent.
      const errorCode = 'ErrorCode' in errorResponse ? errorResponse.ErrorCode : input.statusCode;
      const message = 'Message' in errorResponse ? errorResponse.Message : input.reason;
      errorMessage = `${pythonText(errorCode)}: ${pythonText(message)}`;
    } else {
      errorMessage = `eFaktura returned an invalid response: ${input.httpErrorText}`;
    }
    return { returnsEarly: true, errorMessage, postMessage: errorMessage };
  }

  const parsed = parseJson(input.bodyText);
  if (!parsed.ok) {
    const errorMessage = `Invalid response from eFaktura: ${input.jsonErrorText ?? parsed.error.message}`;
    return {
      returnsEarly: false,
      errorMessage,
      postMessage: null,
      moveValues: {
        l10n_rs_edi_state: 'sending_failed',
        l10n_rs_edi_error: errorMessage,
        l10n_rs_edi_invoice: null,
        l10n_rs_edi_purchase_invoice: null,
        l10n_rs_edi_sales_invoice: null,
      },
    };
  }

  const dictResponse = asRecord(parsed.value) ?? {};
  return {
    returnsEarly: false,
    errorMessage: null,
    postMessage: null,
    moveValues: {
      l10n_rs_edi_state: 'sent',
      l10n_rs_edi_error: null,
      l10n_rs_edi_invoice: identifier(dictResponse.InvoiceId),
      l10n_rs_edi_purchase_invoice: identifier(dictResponse.PurchaseInvoiceId),
      l10n_rs_edi_sales_invoice: identifier(dictResponse.SalesInvoiceId),
    },
  };
}
