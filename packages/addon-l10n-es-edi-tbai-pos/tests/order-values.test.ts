import { describe, expect, it } from 'bun:test';

import {
  attachmentValues,
  createEdiDocumentValues,
  creditNoteValues,
  documentName,
} from '../index';

describe('documentName', () => {
  it('names the document after the pos reference', () => {
    expect(documentName('Order 00001-001-0001')).toBe('Order 00001-001-0001');
  });

  it('follows the pos reference exactly, without truncation', () => {
    // test_tbai_pos_order_number_unique_across_devices: two devices can share
    // the same pos_reference (each keeps its own receipt counter); the base
    // module's chain sequence is what keeps the TicketBAI numbers unique.
    const reference = 'Order 00001-001-0001';
    expect(documentName(reference)).toBe(reference);
  });
});

describe('createEdiDocumentValues', () => {
  it('builds the document create values', () => {
    const date = new Date('2026-01-02T03:04:05Z');
    expect(
      createEdiDocumentValues({ name: 'Order 00001-001-0001', companyId: 7, dateOrder: date }),
    ).toEqual({
      name: 'Order 00001-001-0001',
      company_id: 7,
      is_cancel: false,
      date,
    });
  });

  it('never marks the POS document as a cancellation', () => {
    expect(
      createEdiDocumentValues({ name: 'Order', companyId: 1, dateOrder: '2026-01-02' }).is_cancel,
    ).toBe(false);
  });
});

describe('attachmentValues', () => {
  it('attaches the XML to the order as <name>_post.xml', () => {
    expect(attachmentValues({ name: 'Order 00001-001-0001', orderId: 42 })).toEqual({
      attachment_name: 'Order 00001-001-0001_post.xml',
      res_model: 'pos.order',
      res_id: 42,
    });
  });
});

describe('creditNoteValues', () => {
  const date = new Date('2026-01-02T03:04:05Z');
  const postDocument = { id: 5, name: 'Order 00001-001-0001' };

  it('describes the refunded order', () => {
    expect(
      creditNoteValues({
        postDocument,
        dateOrder: date,
        posReference: 'Order 00001-001-0001',
      }),
    ).toEqual({
      is_refund: true,
      refund_reason: 'R5',
      refunded_doc: postDocument,
      refunded_doc_invoice_date: date,
      refunded_name: 'Order 00001-001-0001',
    });
  });

  it('is empty without a refunded order', () => {
    expect(creditNoteValues(null)).toEqual({
      is_refund: false,
      refund_reason: 'R5',
      refunded_doc: false,
      refunded_doc_invoice_date: false,
      refunded_name: false,
    });
  });

  it('normalizes an empty post document to false', () => {
    expect(
      creditNoteValues({ postDocument: null, dateOrder: date, posReference: 'Order' }).refunded_doc,
    ).toBe(false);
  });

  it('keeps R5 even for a refund of a full invoice, which the POS cannot create', () => {
    // The POS order is always simplified (pos_order.py:227), so the reason is
    // hard-coded rather than taken from l10n_es_invoice_type.
    expect(creditNoteValues(null).refund_reason).toBe('R5');
  });
});
