// Pure port of the invoice-report EDI embedding decision of Odoo 20.
// Source: odoo-old/addons/account_edi/models/ir_actions_report.py:12-47
//
// The PDF read/write and the attachment embedding are the caller's; the
// predicate decides whether the embedding loop runs.

import type { MoveState } from '@odoo/addon-account';

export interface InvoiceReportEmbeddingInput {
  /** `collected_streams` is truthy. */
  readonly hasCollectedStreams: boolean;
  /** Number of ids the report was rendered for. */
  readonly resIdsCount: number;
  /** `self._is_invoice_report(report_ref)`. */
  readonly isInvoiceReport: boolean;
  /** `invoice.is_sale_document()`. */
  readonly isSaleDocument: boolean;
  readonly state: MoveState;
}

/**
 * _render_qweb_pdf_prepare_streams (ir_actions_report.py:12-47): the EDI
 * documents are embedded only for a single rendered invoice report of a sale
 * document that is not a draft. Whether the move actually has documents to
 * embed is checked inside the loop.
 */
export function shouldEmbedEdiAttachments(input: InvoiceReportEmbeddingInput): boolean {
  return (
    input.hasCollectedStreams &&
    input.resIdsCount === 1 &&
    input.isInvoiceReport &&
    input.isSaleDocument &&
    input.state !== 'draft'
  );
}
