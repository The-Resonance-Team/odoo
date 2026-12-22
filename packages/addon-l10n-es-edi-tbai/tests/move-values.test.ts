import { describe, expect, test } from 'bun:test';
import {
  deliveryDateValue,
  getCreditNoteValues,
  getRefundedValues,
  invoiceOrigin,
  invoiceRate,
  isSimplifiedInvoiceType,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('invoice classification (account_move.py:260-306)', () => {
  test('simplified invoice types are F2 and R5', () => {
    expect(isSimplifiedInvoiceType('F2')).toBe(true);
    expect(isSimplifiedInvoiceType('R5')).toBe(true);
    expect(isSimplifiedInvoiceType('F1')).toBe(false);
    expect(isSimplifiedInvoiceType('R4')).toBe(false);
    expect(isSimplifiedInvoiceType(null)).toBe(false);
  });

  test('the origin is truncated to 250 chars, or manual', () => {
    expect(invoiceOrigin(null)).toBe('manual');
    expect(invoiceOrigin('PO/001')).toBe('PO/001');
    expect(invoiceOrigin('x'.repeat(300))).toHaveLength(250);
  });

  test('the rate is abs(amount_total / amount_total_signed), 1 without a total', () => {
    expect(invoiceRate({ amountTotal: 1210, amountTotalSigned: -1210 })).toBe(1);
    expect(invoiceRate({ amountTotal: 100, amountTotalSigned: 50 })).toBe(2);
    expect(invoiceRate({ amountTotal: 0, amountTotalSigned: 0 })).toBe(1);
  });

  test('the delivery date is kept when set', () => {
    const day = new Date(Date.UTC(2025, 0, 1));
    expect(deliveryDateValue(day)).toBe(day);
    expect(deliveryDateValue(null)).toBeNull();
  });
});

describe('getCreditNoteValues (account_move.py:309-318)', () => {
  const date = new Date(Date.UTC(2025, 0, 1));

  test('a reversal of an Odoo invoice reads the reversed entry', () => {
    const values = getCreditNoteValues({
      moveType: 'out_refund',
      invoiceType: 'R4',
      reversedEntry: {
        name: 'INV/01',
        invoiceDate: date,
        postDocument: { name: 'INV/01' },
      },
      originalInvoiceCredited: 'IGNORED',
      originalInvoiceDate: new Date(Date.UTC(2024, 11, 1)),
    });
    expect(values).toEqual({
      isRefund: true,
      refundReason: 'R4',
      refundedDoc: { name: 'INV/01' },
      refundedDocInvoiceDate: date,
      refundedName: 'INV/01',
    });
  });

  test('without a reversed entry the manual fields are used', () => {
    const manualDate = new Date(Date.UTC(2024, 11, 1));
    const values = getCreditNoteValues({
      moveType: 'out_invoice',
      invoiceType: 'F1',
      reversedEntry: null,
      originalInvoiceCredited: 'INV/MANUAL/00042',
      originalInvoiceDate: manualDate,
    });
    expect(values.isRefund).toBe(false);
    expect(values.refundedDoc).toBeNull();
    expect(values.refundedName).toBe('INV/MANUAL/00042');
    expect(values.refundedDocInvoiceDate).toBe(manualDate);
  });
});

describe('getRefundedValues (l10n_es_edi_tbai_document.py:438-451)', () => {
  const refundedDate = new Date(Date.UTC(2025, 0, 1));

  test('nothing for a non-refund', () => {
    expect(
      getRefundedValues({
        isRefund: false,
        refundedDoc: null,
        refundedName: 'INV/01',
        refundedDate,
      }),
    ).toEqual({});
  });

  test('the source document name gives the serie and number', () => {
    expect(
      getRefundedValues({
        isRefund: true,
        refundedDoc: { name: 'INV/01' },
        refundedName: null,
        refundedDate,
        isTestEnv: true,
      }),
    ).toEqual({ refundedSerie: 'INVTEST', refundedNum: '01', refundedDate });
  });

  test('without a source document the credited name is parsed', () => {
    expect(
      getRefundedValues({
        isRefund: true,
        refundedDoc: null,
        refundedName: 'RINV/2020/00001',
        refundedDate,
        isTestEnv: true,
      }),
    ).toEqual({ refundedSerie: 'RINV/2020TEST', refundedNum: '00001', refundedDate });
  });
});
