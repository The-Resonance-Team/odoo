// Pure ZATCA attachment unlink guards.
// Source: odoo-old/addons/l10n_sa_edi/models/ir_attachment.py
//   _unlink_except_rejected_zatca_document :9-18
//   _unlink_except_validated_pdf_invoices  :20-44
//   _unlink_except_government_document    :46-48
//   _get_posted_pdf_moves_to_check         :50-52
// The `@api.ondelete` raise is replaced by returning the message.

export const REJECTED_ZATCA_DOCUMENT_DESCRIPTION =
  'Rejected ZATCA Document not to be deleted - ثيقة ZATCA المرفوضة لا يجوز حذفها';

/**
 * _unlink_except_rejected_zatca_document (ir_attachment.py:9-18): a rejected
 * ZATCA XML of an existing Saudi move cannot be unlinked.
 */
export function rejectedZatcaDocumentError(input: {
  readonly description?: string | null;
  readonly resModel?: string | null;
  readonly moveExists: boolean;
  readonly moveCountryCode?: string | null;
}): string | null {
  if (
    input.description === REJECTED_ZATCA_DOCUMENT_DESCRIPTION &&
    input.resModel === 'account.move' &&
    input.moveExists &&
    input.moveCountryCode === 'SA'
  ) {
    return "You can't unlink an attachment being an EDI document refused by the government.";
  }
  return null;
}

export interface PdfAttachmentRef {
  readonly id: number;
  readonly name: string;
  readonly resModel?: string | null;
  readonly resField?: string | null;
  readonly resId?: number | null;
  readonly createDate: Date;
}

/**
 * _unlink_except_validated_pdf_invoices (ir_attachment.py:20-44): the invoice
 * PDFs created at or after the last write of an accepted/warning ZATCA
 * document cannot be deleted. `documentWriteDates` is the minimum write date
 * per move id from the document read group.
 */
export function validatedPdfInvoiceError(input: {
  readonly attachments: readonly PdfAttachmentRef[];
  readonly documentWriteDates: ReadonlyMap<number, Date>;
}): string | null {
  const restricted = input.attachments.filter((attachment) => {
    if (
      attachment.resModel !== 'account.move' ||
      attachment.resField !== 'invoice_pdf_report_file' ||
      !attachment.resId
    ) {
      return false;
    }
    const documentDate = input.documentWriteDates.get(attachment.resId);
    return (
      Boolean(documentDate) && attachment.createDate.getTime() >= (documentDate as Date).getTime()
    );
  });
  if (!restricted.length) {
    return null;
  }
  return `Oops! The invoice PDF(s) are linked to a validated EDI document and cannot be deleted according to ZATCA rules: ${restricted
    .map((attachment) => attachment.name)
    .join(', ')}`;
}

/**
 * _l10n_sa_generate_attachment (l10n_sa_edi_document.py:328-342): a rejected
 * document keeps the name with '-rejected' before .xml and the description
 * the unlink guards look for.
 */
export function rejectedAttachmentName(name: string): string {
  return name.slice(0, -4) + '-rejected.xml';
}

/**
 * _prevent_zatca_rejected_invoice_deletion (account_move.py:41-48): a rejected
 * ZATCA XML attached to a move in a production Saudi company cannot be
 * deleted.
 */
export function rejectedInvoiceDeletionError(input: {
  readonly countryCode?: string | null;
  readonly isProduction: boolean;
  readonly attachments: readonly {
    readonly description?: string | null;
    readonly resModel?: string | null;
  }[];
}): string | null {
  const hasRejectedAttachment = input.attachments.some(
    (attachment) =>
      attachment.description === REJECTED_ZATCA_DOCUMENT_DESCRIPTION &&
      attachment.resModel === 'account.move',
  );
  if (input.countryCode === 'SA' && input.isProduction && hasRejectedAttachment) {
    return 'The Invoice(s) are linked to a validated EDI document and cannot be modified according to ZATCA rules';
  }
  return null;
}

/** _unlink_except_government_document (ir_attachment.py:46-48). */
export function governmentDocumentError(hasDocument: boolean): string | null {
  return hasDocument
    ? "You can't unlink an attachment being a ZATCA document sent to the government"
    : null;
}

/**
 * _get_posted_pdf_moves_to_check (ir_attachment.py:50-52): moves that already
 * have a ZATCA EDI state are excluded from the l10n_sa posted-PDF check.
 */
export function postedPdfMovesToCheck<T extends { readonly l10nSaEdiState?: string | null }>(
  moves: readonly T[],
): T[] {
  return moves.filter((move) => !move.l10nSaEdiState);
}
