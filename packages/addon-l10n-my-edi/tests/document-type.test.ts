import { describe, expect, test } from 'bun:test';

import {
  getDocumentTypeCode,
  getRefundDetails,
  isAdjustmentCode,
  isDebitNotesUsed,
  isSelfBilledCode,
  type DocumentTypeInvoice,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// (Odoo 20 @ 67611077d3ee): _l10n_my_edi_get_document_type_code :757-780,
// _l10n_my_edi_get_refund_details :783-800, _get_original_document_id
// :351-368 and cac:BillingReference :390-397.

const invoice = (overrides: Partial<DocumentTypeInvoice> = {}): DocumentTypeInvoice => ({
  moveType: 'out_invoice',
  isRefund: false,
  paymentState: 'not_paid',
  counterpartMoveTypes: [],
  ...overrides,
});

describe('code families', () => {
  test('self-billed and adjustment codes', () => {
    expect(['11', '12', '13', '14'].map(isSelfBilledCode)).toEqual([true, true, true, true]);
    expect(isSelfBilledCode('01')).toBe(false);
    expect(['02', '03', '04', '12', '13', '14'].map(isAdjustmentCode)).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(isAdjustmentCode('01')).toBe(false);
    expect(isDebitNotesUsed(true)).toBe(true);
    expect(isDebitNotesUsed(false)).toBe(false);
  });
});

describe('document type code (account_edi_xml_ubl_my.py:757-780)', () => {
  test('regular invoices and bills', () => {
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [invoice()],
        debitNotesUsed: false,
      }),
    ).toEqual({
      code: '01',
      originalDocuments: [],
    });
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [invoice({ moveType: 'in_invoice' })],
        debitNotesUsed: false,
      }),
    ).toEqual({ code: '11', originalDocuments: [] });
  });

  test('credit notes are 02, refunds (paid credit notes) are 04', () => {
    const refunded = { name: 'INV/1', externalUuid: 'uuid-1' };
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [
          invoice({
            moveType: 'out_refund',
            isRefund: true,
            refundedDocuments: [refunded],
            paymentState: 'not_paid',
          }),
        ],
        debitNotesUsed: false,
      }),
    ).toEqual({ code: '02', originalDocuments: [refunded] });

    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [
          invoice({
            moveType: 'out_refund',
            isRefund: true,
            refundedDocuments: [refunded],
            paymentState: 'paid',
            counterpartMoveTypes: ['out_payment'],
          }),
        ],
        debitNotesUsed: false,
      }),
    ).toEqual({ code: '04', originalDocuments: [refunded] });
  });

  test('vendor credit notes are 12, their refunds 14', () => {
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [
          invoice({
            moveType: 'in_refund',
            isRefund: true,
            refundedDocuments: [{ name: 'BILL/1' }],
          }),
        ],
        debitNotesUsed: false,
      }).code,
    ).toBe('12');
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [
          invoice({
            moveType: 'in_refund',
            isRefund: true,
            refundedDocuments: [{ name: 'BILL/1' }],
            paymentState: 'paid',
            counterpartMoveTypes: ['in_payment'],
          }),
        ],
        debitNotesUsed: false,
      }).code,
    ).toBe('14');
  });

  test('debit notes are 03 for customers and 13 for vendors', () => {
    const debitOrigin = { name: 'INV/1' };
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [invoice({ debitOrigins: [debitOrigin] })],
        debitNotesUsed: true,
      }),
    ).toEqual({ code: '03', originalDocuments: [debitOrigin] });
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [invoice({ moveType: 'in_invoice', debitOrigins: [debitOrigin] })],
        debitNotesUsed: true,
      }).code,
    ).toBe('13');
  });

  test('without the debit note feature the debit origin is ignored', () => {
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: false,
        invoices: [invoice({ debitOrigins: [{ name: 'INV/1' }] })],
        debitNotesUsed: false,
      }).code,
    ).toBe('01');
  });

  test('a consolidated document without invoices stays 01', () => {
    expect(
      getDocumentTypeCode({ isConsolidatedInvoice: true, invoices: [], debitNotesUsed: true }),
    ).toEqual({
      code: '01',
      originalDocuments: [],
    });
  });

  test('a consolidated document with invoices follows them', () => {
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: true,
        invoices: [invoice({ moveType: 'in_invoice' })],
        debitNotesUsed: true,
      }).code,
    ).toBe('11');
  });
});

describe('refund details (account_edi_xml_ubl_my.py:783-800)', () => {
  const refundedDocument = { name: 'INV/1' };

  test('a paid credit note reconciled with a payment is a refund', () => {
    expect(
      getRefundDetails({
        moveType: 'out_refund',
        paymentStates: ['paid'],
        counterpartMoveTypes: ['out_payment'],
        refundedDocuments: [refundedDocument],
      }),
    ).toEqual({ isRefund: true, refundedDocuments: [refundedDocument] });
  });

  test('reconciliation with the original invoice alone is not a refund', () => {
    expect(
      getRefundDetails({
        moveType: 'out_refund',
        paymentStates: ['paid'],
        counterpartMoveTypes: ['out_invoice'],
      }).isRefund,
    ).toBe(false);
  });

  test('an unpaid credit note is not a refund', () => {
    expect(
      getRefundDetails({
        moveType: 'out_refund',
        paymentStates: ['not_paid'],
        counterpartMoveTypes: ['out_payment'],
      }).isRefund,
    ).toBe(false);
  });

  test('a vendor credit note compares against in_invoice', () => {
    expect(
      getRefundDetails({
        moveType: 'in_refund',
        paymentStates: ['paid'],
        counterpartMoveTypes: ['in_invoice'],
      }).isRefund,
    ).toBe(false);
    expect(
      getRefundDetails({
        moveType: 'in_refund',
        paymentStates: ['paid'],
        counterpartMoveTypes: ['in_payment'],
      }).isRefund,
    ).toBe(true);
  });
});

describe('consolidated adjustment codes', () => {
  test('a consolidated credit note keeps 02, and 04 when it is a refund', () => {
    const refundedDocument = { name: 'CINV/1' };
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: true,
        invoices: [
          invoice({
            moveType: 'out_refund',
            isRefund: true,
            refundedDocuments: [refundedDocument],
            paymentState: 'not_paid',
          }),
        ],
        debitNotesUsed: false,
      }),
    ).toEqual({ code: '02', originalDocuments: [refundedDocument] });
    expect(
      getDocumentTypeCode({
        isConsolidatedInvoice: true,
        invoices: [
          invoice({
            moveType: 'out_refund',
            isRefund: true,
            refundedDocuments: [refundedDocument],
            paymentState: 'paid',
            counterpartMoveTypes: ['out_payment'],
          }),
        ],
        debitNotesUsed: false,
      }).code,
    ).toBe('04');
  });
});
