/**
 * Invoice submission to the Greek IAP proxy.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_move.py:89-230,274-311`.
 */
import type { DocumentSnapshot } from './documents';
import { odooDateToString, odooDatetimeToString, odooFloatRepr } from './format';

/** Message kept when the proxy result cannot be interpreted (account_move.py:154-157). */
export const UNKNOWN_RESULT_MESSAGE =
  'The electronic invoice submission result could not be confirmed. ' +
  'Retry the submission to retrieve the existing result.';

/** Fallback message of an `invalid_request` proxy error (account_move.py:298-301). */
export const INVALID_REQUEST_MESSAGE =
  'The electronic invoice request could not be processed. ' +
  'Please contact Odoo support if the problem persists.';

/**
 * Invoice id unique across Odoo databases.
 *
 * Odoo 20 `account_move.py:89-93` (`_l10n_gr_edi_get_provider_invoice_id`):
 * `<database.uuid>-<move id>`.
 */
export function providerInvoiceId(databaseUuid: string, moveId: number): string {
  return `${databaseUuid}-${moveId}`;
}

/** Plain values `_l10n_gr_edi_prepare_invoice_proxy_request` reads from the move. */
export interface InvoiceProxyRequestInput {
  /** Generated myDATA XML, already serialized (Odoo renders the QWeb template first). */
  xml: string;
  invoiceName: string;
  amountTotal: number;
  currencyDecimalPlaces: number;
  invoiceDatetime: Date;
  invoiceId: string;
  currencyName: string;
  issueDate: Date;
}

/** Values sent as the `send_invoice` proxy parameters. */
export interface InvoiceProxyRequestValues {
  xml: string;
  invoice_name: string;
  invoice_amount_total: string;
  invoice_datetime: string;
  invoice_id: string;
  invoice_currency: string;
  issue_date: string;
}

/**
 * Build the `send_invoice` request parameters.
 *
 * Odoo 20 `account_move.py:95-114` (`_l10n_gr_edi_prepare_invoice_proxy_request`):
 * the XML is the rendered myDATA invoice, the total uses `float_repr` at the
 * currency precision and both dates use Odoo's field string formats. The QWeb
 * rendering and XML cleanup (`:98-104`) are not ported; `xml` is taken as
 * already serialized.
 */
export function invoiceProxyRequestValues(
  input: InvoiceProxyRequestInput,
): InvoiceProxyRequestValues {
  return {
    xml: input.xml,
    invoice_name: input.invoiceName,
    invoice_amount_total: odooFloatRepr(input.amountTotal, input.currencyDecimalPlaces),
    invoice_datetime: odooDatetimeToString(input.invoiceDatetime),
    invoice_id: input.invoiceId,
    invoice_currency: input.currencyName,
    issue_date: odooDateToString(input.issueDate),
  };
}

/** Decision of `_l10n_gr_edi_prepare_invoice_submission`. */
export type SubmissionPlan =
  | { action: 'skip' }
  | { action: 'reuse'; document: DocumentSnapshot }
  | { action: 'create' };

/**
 * Decide whether to send an invoice and which document to reuse.
 *
 * Odoo 20 `account_move.py:116-151` (`_l10n_gr_edi_prepare_invoice_submission`):
 * a move that already has an `invoice_sent` document is skipped (rechecked
 * after locking), an `invoice_pending` document is reused so its timestamp and
 * exact XML survive retries, otherwise a pending document is created. Document
 * and attachment creation are ORM side effects left to the caller.
 */
export function planSubmission(input: {
  sentDocument?: DocumentSnapshot | null;
  pendingDocument?: DocumentSnapshot | null;
}): SubmissionPlan {
  if (input.sentDocument) {
    return { action: 'skip' };
  }
  if (input.pendingDocument) {
    return { action: 'reuse', document: input.pendingDocument };
  }
  return { action: 'create' };
}

/**
 * XML attachment name of a submission.
 *
 * Odoo 20 `account_move.py:143`:
 * `mydata_<invoice name, / replaced by _>.xml`.
 */
export function submissionAttachmentName(invoiceName: string): string {
  return `mydata_${invoiceName.replaceAll('/', '_')}.xml`;
}

/** A successful proxy response entry (account_move.py:165-176). */
export interface InvoiceProxySuccess {
  b1_auth_string: string;
  provider_uid: string;
  mark: string;
  uid: string;
  qrUrl: string;
  inv_identifier: string;
  provider_qrUrl: string;
}

/** Document values written for an issued invoice (account_move.py:178-190). */
export interface InvoiceSentValues {
  state: 'invoice_sent';
  message: false;
  mydata_mark: string;
  mydata_uid: string;
  mydata_url: string;
  mydata_authentication_code: string;
  provider_uid: string;
  provider_invoice_identifier: string;
  provider_qr_url: string;
  provider_pdf_state: 'pending';
  provider_pdf_error: false;
}

/** Outcome of `_l10n_gr_edi_handle_invoice_proxy_result`. */
export type InvoiceProxyResultDecision =
  | {
      kind: 'sent';
      values: InvoiceSentValues;
      /** Odoo clears `invoice_pdf_report_file` when a PDF exists (account_move.py:192-194). */
      discardGeneratedPdf: true;
      /** Odoo unlinks other `invoice_error` documents (account_move.py:196-201). */
      unlinkOtherErrorDocuments: true;
    }
  | { kind: 'error'; values: { state: 'invoice_error'; message: string } }
  | { kind: 'unknown'; message: string };

/** Fields a successful response must carry (account_move.py:168-176). */
const SUCCESS_FIELDS = [
  'b1_auth_string',
  'provider_uid',
  'mark',
  'uid',
  'qrUrl',
  'inv_identifier',
  'provider_qrUrl',
] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Python truthiness of a response field. */
function truthy(value: unknown): boolean {
  return typeof value === 'string' ? value.length > 0 : Boolean(value);
}

/** `upstream_status is None or 200 <= s < 300 or 400 <= s < 500`. */
function statusAcceptsError(upstreamStatus: unknown): boolean {
  if (upstreamStatus === null || upstreamStatus === undefined) {
    return true;
  }
  if (typeof upstreamStatus !== 'number') {
    return false;
  }
  return (
    (upstreamStatus >= 200 && upstreamStatus < 300) ||
    (upstreamStatus >= 400 && upstreamStatus < 500)
  );
}

/**
 * Decide what an IAP response does to the pending document.
 *
 * Odoo 20 `account_move.py:153-230` (`_l10n_gr_edi_handle_invoice_proxy_result`):
 * a non-dictionary result only sets a message; a response with `success=True`
 * and every provider field present marks the invoice sent (with the PDF
 * pending), a `tf1`/`tf2` transmission failure and any other error accepted by
 * the HTTP status mark it failed, everything else stays pending with the
 * unknown-result message. The ORM writes, PDF discard and error-document
 * unlink are returned as flags or values for the caller.
 */
export function classifyInvoiceProxyResult(result: unknown): InvoiceProxyResultDecision {
  if (!isPlainObject(result)) {
    return { kind: 'unknown', message: UNKNOWN_RESULT_MESSAGE };
  }
  const response = result.response;
  const upstreamStatus = result.upstream_status;

  if (
    isPlainObject(response) &&
    response.success === true &&
    SUCCESS_FIELDS.every((field) => truthy(response[field]))
  ) {
    return {
      kind: 'sent',
      values: {
        state: 'invoice_sent',
        message: false,
        mydata_mark: String(response.mark),
        mydata_uid: String(response.uid),
        mydata_url: String(response.qrUrl),
        mydata_authentication_code: String(response.b1_auth_string),
        provider_uid: String(response.provider_uid),
        provider_invoice_identifier: String(response.inv_identifier),
        provider_qr_url: String(response.provider_qrUrl),
        provider_pdf_state: 'pending',
        provider_pdf_error: false,
      },
      discardGeneratedPdf: true,
      unlinkOtherErrorDocuments: true,
    };
  }

  if (
    isPlainObject(response) &&
    response.success === false &&
    (response.error === 'tf1' || response.error === 'tf2')
  ) {
    return {
      kind: 'error',
      values: {
        state: 'invoice_error',
        message:
          'The invoice was not issued because of a transmission failure ' +
          `(${response.error.toUpperCase()}). Retry the submission.`,
      },
    };
  }

  if (
    isPlainObject(response) &&
    response.success === false &&
    truthy(response.error) &&
    statusAcceptsError(upstreamStatus)
  ) {
    return {
      kind: 'error',
      values: { state: 'invoice_error', message: String(response.error) },
    };
  }

  return { kind: 'unknown', message: UNKNOWN_RESULT_MESSAGE };
}

/** Outcome of an `AccountEdiProxyError` during submission (account_move.py:288-306). */
export type ProxyErrorDecision =
  | { kind: 'document'; values: { state: 'invoice_error'; message: string } }
  | { kind: 'message'; message: string };

/**
 * Decide what a proxy error does to the pending document.
 *
 * Odoo 20 `account_move.py:288-306`: `invalid_request` writes an error state
 * with the error message or a support fallback; `e_invoo_request_failed` and
 * every other code only set the unknown-result message (or the provider
 * message for `e_invoo_request_failed`).
 */
export function classifyProxyError(
  code: string | null | undefined,
  message: string | null | undefined,
): ProxyErrorDecision {
  if (code === 'invalid_request') {
    return {
      kind: 'document',
      values: { state: 'invoice_error', message: message || INVALID_REQUEST_MESSAGE },
    };
  }
  if (code === 'e_invoo_request_failed') {
    return { kind: 'message', message: message || UNKNOWN_RESULT_MESSAGE };
  }
  return { kind: 'message', message: UNKNOWN_RESULT_MESSAGE };
}
