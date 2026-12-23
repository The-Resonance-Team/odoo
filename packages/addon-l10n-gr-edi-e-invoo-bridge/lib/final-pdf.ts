/**
 * Final PDF upload of the e-invoo direct bridge.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move_send.py:11-68`.
 * The parent-token helper is reproduced from
 * `l10n_gr_edi_e_invoo/models/l10n_gr_edi_document.py:33-36` because this
 * branch does not carry the parent package.
 */
import { upstreamStatusSucceeded } from './api';
import { base64Encode } from './base64';
import { E_INVOO_TOKEN_NOT_SET } from './errors';
import { isDict } from './values';

/** Provider-side state of the final PDF upload (l10n_gr_edi_document.py:22-27). */
export type ProviderPdfState = 'pending' | 'sent' | 'error';

/** Document fields the upload decisions read. */
export interface PdfDocumentSnapshot {
  id: number;
  state: string;
  providerInvoiceIdentifier?: string | false | null;
  providerQrUrl?: string | false | null;
  providerPdfState?: ProviderPdfState | null;
}

/**
 * Path component of a URL, like Python's `urlsplit(url).path`.
 *
 * The query and fragment are dropped; an absolute URL keeps its path, a
 * scheme-only value keeps what follows the colon and a plain string is its
 * own path.
 */
function urlsplitPath(url: string): string {
  let rest = url;
  const hash = rest.indexOf('#');
  if (hash !== -1) {
    rest = rest.slice(0, hash);
  }
  const query = rest.indexOf('?');
  if (query !== -1) {
    rest = rest.slice(0, query);
  }
  const withAuthority = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.exec(rest);
  if (withAuthority) {
    const afterScheme = rest.slice(withAuthority[0].length);
    const slash = afterScheme.indexOf('/');
    return slash === -1 ? '' : afterScheme.slice(slash);
  }
  if (rest.startsWith('//')) {
    const slash = rest.indexOf('/', 2);
    return slash === -1 ? '' : rest.slice(slash);
  }
  const scheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.exec(rest);
  if (scheme) {
    return rest.slice(scheme[0].length);
  }
  return rest;
}

/**
 * Last path segment of the provider QR URL, used as parent token.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/l10n_gr_edi_document.py:33-36`
 * (`_l10n_gr_edi_get_provider_parent_token`): `urlsplit(url).path` with
 * trailing slashes stripped, then its last `/` segment; `False` when the URL
 * has no path.
 */
export function parentTokenFromQrUrl(
  providerQrUrl: string | false | null | undefined,
): string | false {
  const path = urlsplitPath(providerQrUrl || '').replace(/\/+$/, '');
  if (!path) {
    return false;
  }
  const segments = path.split('/');
  return segments[segments.length - 1];
}

/**
 * Document whose final PDF is uploaded, or `null`.
 *
 * Odoo 20 `account_move_send.py:14-19`: the first document in recordset order
 * that is `invoice_sent` with a provider invoice identifier; `null` when none
 * exists or its PDF was already sent. Recordset order is the document
 * `_order` (`datetime DESC, id DESC`), so callers pass documents in that
 * order.
 */
export function finalPdfUploadDocument(
  documents: readonly PdfDocumentSnapshot[],
): PdfDocumentSnapshot | null {
  const document = documents.find(
    (candidate) =>
      candidate.state === 'invoice_sent' && Boolean(candidate.providerInvoiceIdentifier),
  );
  if (!document || document.providerPdfState === 'sent') {
    return null;
  }
  return document;
}

/** Default error when the invoice was issued but the PDF step failed (account_move_send.py:56). */
export const E_INVOO_PDF_COMPLETION_ERROR_MESSAGE =
  'The invoice was issued, but the electronic invoicing process could not be completed.';

/** Error when the PDF content or the parent token is missing (account_move_send.py:34). */
export const E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE =
  'Missing invoice PDF content or provider parent token.';

/** `save_invoice_fpdf` JSON body (account_move_send.py:41-45). */
export interface FinalPdfUploadRequest {
  invoice_id: string;
  parent_token: string;
  pdf_b64: string;
}

/**
 * Build the `save_invoice_fpdf` JSON body.
 *
 * Odoo 20 `account_move_send.py:41-45`: the provider invoice id, the parent
 * token and the base64-encoded PDF content.
 */
export function finalPdfUploadRequest(input: {
  invoiceId: string;
  parentToken: string;
  pdfContent: Uint8Array;
}): FinalPdfUploadRequest {
  return {
    invoice_id: input.invoiceId,
    parent_token: input.parentToken,
    pdf_b64: base64Encode(input.pdfContent),
  };
}

/** Plain values `_l10n_gr_edi_try_upload_final_pdf` reads from the invoice. */
export interface FinalPdfUploadInput {
  /** `invoice.l10n_gr_edi_document_ids`, in recordset order. */
  documents: readonly PdfDocumentSnapshot[];
  /** `invoice.company_id.sudo().l10n_gr_edi_methodoos_api_token`. */
  apiToken?: string | false | null;
  /** `invoice_data.pdf_attachment_values.raw`. */
  pdfAttachmentRaw?: Uint8Array | null;
  /** `invoice.invoice_pdf_report_id.sudo().raw`, reused on retry (account_move_send.py:27-29). */
  invoicePdfReportRaw?: Uint8Array | null;
  /** `invoice._l10n_gr_edi_get_provider_invoice_id()`. */
  invoiceId: string;
}

/** Document values and invoice-data error of a failed upload (account_move_send.py:61-68). */
export interface FinalPdfUploadErrorValues {
  documentValues: { provider_pdf_state: 'error'; provider_pdf_error: string };
  invoiceError: { error_title: string; errors: string[] };
}

/** What the upload attempt does before any HTTP call. */
export type FinalPdfUploadPlan =
  | { kind: 'skip' }
  | { kind: 'upload'; document: PdfDocumentSnapshot; request: FinalPdfUploadRequest }
  | ({ kind: 'error'; document: PdfDocumentSnapshot } & FinalPdfUploadErrorValues);

function hasBytes(value: Uint8Array | null | undefined): value is Uint8Array {
  return value !== null && value !== undefined && value.length > 0;
}

function errorValues(message: string): FinalPdfUploadErrorValues {
  return {
    documentValues: { provider_pdf_state: 'error', provider_pdf_error: message },
    invoiceError: {
      error_title: 'Error when completing electronic invoicing',
      errors: [message],
    },
  };
}

function errorPlan(document: PdfDocumentSnapshot, message: string): FinalPdfUploadPlan {
  return { kind: 'error', document, ...errorValues(message) };
}

/**
 * Decide whether and with what body the final PDF is uploaded.
 *
 * Odoo 20 `account_move_send.py:14-46` (`_l10n_gr_edi_try_upload_final_pdf`):
 * nothing without an issued document or when its PDF was sent; otherwise the
 * parent token comes from the provider QR URL and the PDF from the send data
 * or the attached report. A missing API token, PDF content or parent token
 * produces the error values instead of a request. The HTTP call and ORM
 * writes are left to the caller.
 */
export function finalPdfUploadPlan(input: FinalPdfUploadInput): FinalPdfUploadPlan {
  const document = finalPdfUploadDocument(input.documents);
  if (!document) {
    return { kind: 'skip' };
  }

  const parentToken = parentTokenFromQrUrl(document.providerQrUrl);
  const pdfContent = hasBytes(input.pdfAttachmentRaw)
    ? input.pdfAttachmentRaw
    : hasBytes(input.invoicePdfReportRaw)
      ? input.invoicePdfReportRaw
      : null;

  if (!input.apiToken) {
    return errorPlan(document, E_INVOO_TOKEN_NOT_SET);
  }
  if (!pdfContent || !parentToken) {
    return errorPlan(document, E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE);
  }

  return {
    kind: 'upload',
    document,
    request: finalPdfUploadRequest({
      invoiceId: input.invoiceId,
      parentToken,
      pdfContent,
    }),
  };
}

/** Values written after the upload attempt. */
export interface FinalPdfUploadOutcome {
  documentValues:
    | { provider_pdf_state: 'sent'; provider_pdf_error: false }
    | { provider_pdf_state: 'error'; provider_pdf_error: string };
  invoiceError: { error_title: string; errors: string[] } | null;
}

/**
 * Outcome of a failed upload request.
 *
 * Odoo 20 `account_move_send.py:58-68`: the `EInvooRequestError` message is
 * written on the document and added to the invoice data as an actionable
 * error.
 */
export function finalPdfUploadErrorOutcome(message: string): FinalPdfUploadOutcome {
  return errorValues(message);
}

/** Provider answer fields read after the upload; a dictionary may miss keys. */
export interface FinalPdfUploadResult {
  upstream_status?: number | null;
  response?: unknown;
}

/**
 * Outcome of a provider answer.
 *
 * Odoo 20 `account_move_send.py:47-56`: a 2xx upstream status marks the PDF
 * sent; otherwise the provider `error` message is used, or the default
 * completion error when it is absent. A non-dictionary response behaves as
 * an empty one here (in Python `.get` would fail on a non-dictionary value).
 */
export function finalPdfUploadOutcome(result: FinalPdfUploadResult): FinalPdfUploadOutcome {
  if (upstreamStatusSucceeded(result.upstream_status)) {
    return {
      documentValues: { provider_pdf_state: 'sent', provider_pdf_error: false },
      invoiceError: null,
    };
  }
  const providerResponse = result.response ?? {};
  const providerError = isDict(providerResponse) ? providerResponse.error : undefined;
  const errorMessage =
    typeof providerError === 'string' && providerError.length > 0
      ? providerError
      : E_INVOO_PDF_COMPLETION_ERROR_MESSAGE;
  return finalPdfUploadErrorOutcome(errorMessage);
}
