// Veri*Factu document selection and the POS state / warning / QR computes.
import { qrCodeImgUrl } from './qr';
import type {
  VerifactuDocumentLike,
  VerifactuDocumentType,
  VerifactuPosState,
  WarningLevel,
} from './types';

/**
 * `_filter_waiting` (l10n_es_edi_verifactu/models/verifactu_document.py:301-302): a document
 * with no state yet but a generated JSON attachment is waiting to be sent.
 * Documents are expected in Odoo's `_order` (`create_date DESC, id DESC`).
 */
export function isWaitingDocument(document: VerifactuDocumentLike): boolean {
  return !document.state && Boolean(document.hasJsonAttachment);
}

/** `_filter_waiting` over several documents (verifactu_document.py:301-302). */
export function waitingDocuments<T extends VerifactuDocumentLike>(documents: readonly T[]): T[] {
  return documents.filter(isWaitingDocument);
}

/**
 * `_get_last` (l10n_es_edi_verifactu/models/verifactu_document.py:304-305): the most recent
 * document of a type that has a JSON attachment. Relies on the input order (most recent
 * first), like `recordset.sorted()`.
 */
export function lastDocument<T extends VerifactuDocumentLike>(
  documents: readonly T[],
  documentType: VerifactuDocumentType,
): T | null {
  return (
    documents.find((doc) => doc.documentType === documentType && Boolean(doc.hasJsonAttachment)) ??
    null
  );
}

/**
 * `_get_state` (l10n_es_edi_verifactu/models/verifactu_document.py:307-321): the most recent
 * registered (accepted or registered with errors) document wins, and a cancellation makes
 * the record `cancelled`. Otherwise a rejected document, then an invalid one, is reported.
 * Odoo returns `False` when nothing applies; the port returns `null`.
 */
export function documentsState(
  documents: readonly VerifactuDocumentLike[],
): VerifactuPosState | null {
  const lastRegistered = documents.find(
    (doc) => doc.state === 'registered_with_errors' || doc.state === 'accepted',
  );
  if (lastRegistered) {
    return lastRegistered.documentType === 'cancellation' ? 'cancelled' : lastRegistered.state;
  }
  if (documents.some((doc) => doc.state === 'rejected')) return 'rejected';
  if (documents.some((doc) => doc.state === 'invalid')) return 'invalid';
  return null;
}

/** The warning text and level of one POS order. */
export interface PosOrderWarning {
  readonly warning: string | null;
  readonly warningLevel: WarningLevel | null;
}

/**
 * `_compute_l10n_es_edi_verifactu_warning` (l10n_es_edi_verifactu_pos/models/pos_order.py:59-78):
 * the last document's AEAT errors (warning when registered with errors, danger otherwise),
 * with the waiting notice appended last at info level when no level was set. Odoo stores
 * HTML; the English text is returned here.
 */
export function posOrderWarning(documents: readonly VerifactuDocumentLike[]): PosOrderWarning {
  const last = documents[0] ?? null;
  let warning: string | null = null;
  let warningLevel: WarningLevel | null = null;

  if (last?.state === 'registered_with_errors') {
    warning = last.errors ?? null;
    warningLevel = 'warning';
  } else if (last?.errors) {
    warning = last.errors;
    warningLevel = 'danger';
  }

  if (last && isWaitingDocument(last)) {
    warning = `${warning ? `${warning}\n` : ''}A Veri*Factu document is waiting to be sent as soon as possible.`;
    warningLevel = warningLevel ?? 'info';
  }
  return { warning, warningLevel };
}

/**
 * `_compute_l10n_es_edi_verifactu_qr_code` (l10n_es_edi_verifactu_pos/models/pos_order.py:87-95):
 * an existing invoice's QR wins; otherwise the QR of the last submission document. Odoo
 * returns `False` when there is nothing; the port returns `null`.
 */
export function posOrderQrCode(input: {
  readonly invoice: { readonly qrCode: string | null } | null;
  readonly documents: readonly VerifactuDocumentLike[];
  readonly qrEndpoint: string;
}): string | null {
  if (input.invoice) return input.invoice.qrCode;
  const lastSubmission = lastDocument(input.documents, 'submission');
  if (!lastSubmission) return null;
  return qrCodeImgUrl({
    recordIdentifier: lastSubmission.recordIdentifier ?? null,
    documentType: lastSubmission.documentType,
    endpointUrl: input.qrEndpoint,
  });
}
