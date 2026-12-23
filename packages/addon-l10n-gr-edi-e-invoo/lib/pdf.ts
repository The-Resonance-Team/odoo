/**
 * Final PDF upload to the Greek provider.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_move_send.py` and
 * `models/l10n_gr_edi_document.py:33-36`.
 */
import type { MydataDocumentState } from './documents';

/** Provider-side state of the final PDF upload (l10n_gr_edi_document.py:22-27). */
export type ProviderPdfState = 'pending' | 'sent' | 'error';

/** Document fields the upload decisions read. */
export interface PdfDocumentSnapshot {
  id: number;
  state: MydataDocumentState;
  providerInvoiceIdentifier?: string | null;
  providerQrUrl?: string | null;
  providerPdfState?: ProviderPdfState | null;
}

/**
 * Path component of a URL, like Python's `urlsplit(url).path`.
 *
 * Handles the absolute URLs of the provider QR codes and plain strings; the
 * query and fragment are dropped.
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
 * Odoo 20 `l10n_gr_edi_document.py:33-36`
 * (`_l10n_gr_edi_get_provider_parent_token`): `urlsplit(url).path` with
 * trailing slashes stripped, then its last `/` segment; `False` when the URL
 * has no path.
 */
export function parentTokenFromQrUrl(providerQrUrl: string | null | undefined): string | false {
  const path = urlsplitPath(providerQrUrl ?? '').replace(/\/+$/, '');
  if (!path) {
    return false;
  }
  const segments = path.split('/');
  return segments[segments.length - 1];
}

/**
 * Document whose final PDF is uploaded, or `null`.
 *
 * Odoo 20 `account_move_send.py:12-20`: the first document in recordset order
 * that is `invoice_sent` and has a provider invoice identifier; nothing when
 * none exists or its PDF was already sent. Recordset order is the document
 * `_order` (`datetime DESC, id DESC`), so callers pass documents in that
 * order.
 */
export function finalPdfDocument(
  documents: readonly PdfDocumentSnapshot[],
): PdfDocumentSnapshot | null {
  const document = documents.find(
    (candidate) => candidate.state === 'invoice_sent' && !!candidate.providerInvoiceIdentifier,
  );
  if (!document || document.providerPdfState === 'sent') {
    return null;
  }
  return document;
}

/** Parameters of the `save_final_pdf` proxy route (account_move_send.py:40-47). */
export interface FinalPdfUploadRequest {
  invoice_id: string;
  parent_token: string;
  pdf_b64: string;
}

function base64Encode(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

/**
 * Build the `save_final_pdf` parameters.
 *
 * Odoo 20 `account_move_send.py:40-47`: the provider invoice id, the parent
 * token from the provider QR URL and the base64-encoded final PDF.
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

/**
 * Whether the provider accepted the final PDF.
 *
 * Odoo 20 `account_move_send.py:52`:
 * `200 <= result.get('upstream_status', -1) < 300`; a missing status is the
 * default `-1` and a non-numeric value cannot be in the range.
 */
export function pdfUploadOutcome(upstreamStatus?: number | null): boolean {
  return typeof upstreamStatus === 'number' && upstreamStatus >= 200 && upstreamStatus < 300;
}

/** Default upload error (account_move_send.py:32-35). */
export const PDF_UPLOAD_ERROR_MESSAGE =
  'The invoice was issued, but the electronic invoicing process could not be completed. ' +
  'Please retry Send & Print later.';

/**
 * Error message after a proxy error.
 *
 * Odoo 20 `account_move_send.py:49-50`: only `invalid_request` and
 * `e_invoo_request_failed` with a non-empty message replace the default.
 */
export function pdfUploadErrorMessage(
  code: string | null | undefined,
  message: string | null | undefined,
): string {
  if ((code === 'invalid_request' || code === 'e_invoo_request_failed') && message) {
    return message;
  }
  return PDF_UPLOAD_ERROR_MESSAGE;
}

/** Document values and invoice-data error of an upload attempt. */
export interface PdfUploadResult {
  documentValues:
    | { provider_pdf_state: 'sent'; provider_pdf_error: false }
    | { provider_pdf_state: 'error'; provider_pdf_error: string };
  invoiceError: { error_title: string; errors: string[] } | null;
}

/**
 * Values written after the upload attempt.
 *
 * Odoo 20 `account_move_send.py:53-67`: success records `sent`, failure
 * records `error` with the message and adds an actionable error to the
 * invoice data under the title "Error when completing electronic invoicing".
 */
export function pdfUploadResult(succeeded: boolean, errorMessage: string): PdfUploadResult {
  if (succeeded) {
    return {
      documentValues: { provider_pdf_state: 'sent', provider_pdf_error: false },
      invoiceError: null,
    };
  }
  return {
    documentValues: { provider_pdf_state: 'error', provider_pdf_error: errorMessage },
    invoiceError: {
      error_title: 'Error when completing electronic invoicing',
      errors: [errorMessage],
    },
  };
}
