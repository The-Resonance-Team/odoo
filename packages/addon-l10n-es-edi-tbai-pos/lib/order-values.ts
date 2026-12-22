// TicketBAI document values of one POS order.
// Sources: odoo-old/addons/l10n_es_edi_tbai_pos/models/pos_order.py:160-170
// and 217-230.

/**
 * `_l10n_es_tbai_get_document_name` (pos_order.py:160-162): a POS document is
 * named by the order's `pos_reference`.
 */
export function documentName(posReference: string): string {
  return posReference;
}

/** The values `_l10n_es_tbai_create_edi_document` writes (pos_order.py:164-170). */
export interface TbaiPosEdiDocumentValues<TDate> {
  readonly name: string;
  readonly company_id: number;
  readonly is_cancel: false;
  readonly date: TDate;
}

/**
 * `_l10n_es_tbai_create_edi_document` (pos_order.py:164-170): the document is
 * named by the order, bound to its company and order date and never a
 * cancellation. Odoo takes a `cancel=False` argument but ignores it and
 * always stores `is_cancel: False`; the `sudo().create()` is the ORM
 * boundary.
 */
export function createEdiDocumentValues<TDate>(input: {
  readonly name: string;
  readonly companyId: number;
  readonly dateOrder: TDate;
}): TbaiPosEdiDocumentValues<TDate> {
  return {
    name: input.name,
    company_id: input.companyId,
    is_cancel: false,
    date: input.dateOrder,
  };
}

/** The attachment metadata of `_l10n_es_tbai_get_attachment_values` (pos_order.py:217-222). */
export interface TbaiPosAttachmentValues {
  readonly attachment_name: string;
  readonly res_model: 'pos.order';
  readonly res_id: number;
}

/**
 * `_l10n_es_tbai_get_attachment_values` (pos_order.py:217-222): the XML is
 * attached to the order as `<order name>_post.xml`.
 */
export function attachmentValues(input: {
  readonly name: string;
  readonly orderId: number;
}): TbaiPosAttachmentValues {
  return {
    attachment_name: `${input.name}_post.xml`,
    res_model: 'pos.order',
    res_id: input.orderId,
  };
}

/** A refunded order, reduced to the fields the credit-note values read. */
export interface TbaiRefundedOrder<TDocument> {
  readonly postDocument: TDocument | null;
  readonly dateOrder: Date | string;
  readonly posReference: string;
}

/** The credit-note values of `_l10n_es_tbai_get_credit_note_values` (pos_order.py:224-230). */
export interface TbaiCreditNoteValues<TDocument> {
  readonly is_refund: boolean;
  readonly refund_reason: 'R5';
  readonly refunded_doc: TDocument | false;
  readonly refunded_doc_invoice_date: Date | string | false;
  readonly refunded_name: string | false;
}

/**
 * `_l10n_es_tbai_get_credit_note_values` (pos_order.py:224-230): a linked
 * refunded order makes this a refund with reason `R5` (simplified invoice),
 * carrying the refunded order's document, order date and document name;
 * otherwise every field is empty.
 */
export function creditNoteValues<TDocument>(
  refundedOrder: TbaiRefundedOrder<TDocument> | null,
): TbaiCreditNoteValues<TDocument> {
  if (!refundedOrder) {
    return {
      is_refund: false,
      refund_reason: 'R5',
      refunded_doc: false,
      refunded_doc_invoice_date: false,
      refunded_name: false,
    };
  }
  return {
    is_refund: true,
    refund_reason: 'R5',
    // An empty recordset is falsy in Odoo; null is normalized to false.
    refunded_doc: refundedOrder.postDocument ?? false,
    refunded_doc_invoice_date: refundedOrder.dateOrder,
    refunded_name: documentName(refundedOrder.posReference),
  };
}
