import { describe, expect, test } from 'bun:test';

import {
  posOrderCheck,
  posOrderInvoiceName,
  posRecordValues,
  simplifiedInvoiceName,
  type PosRecordValuesInput,
  type VerifactuDocumentLike,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

function doc(overrides: Partial<VerifactuDocumentLike> = {}): VerifactuDocumentLike {
  return {
    documentType: 'submission',
    state: 'accepted',
    hasJsonAttachment: true,
    errors: null,
    ...overrides,
  };
}

function input(overrides: Partial<PosRecordValuesInput> = {}): PosRecordValuesInput {
  return {
    companyId: 1,
    orderId: 10,
    cancellation: false,
    orderState: 'paid',
    documents: [],
    refundedOrder: null,
    refundReason: null,
    dateOrder: '2024-12-30 00:00:00',
    configId: 1,
    sequenceNumber: 1,
    partner: { id: 7 },
    taxApplicability: '01',
    ...overrides,
  };
}

describe('simplified invoice names', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:278-284
  test('str(config)/zfill(sequence, 6)', () => {
    expect(simplifiedInvoiceName(1, 1)).toBe('1/000001');
    expect(simplifiedInvoiceName(1, 0)).toBe('1/000000');
    expect(simplifiedInvoiceName(12, 1234567)).toBe('12/1234567');
    expect(simplifiedInvoiceName(3, -1)).toBe('3/-00001');
  });

  test('the invoice name wins when the order has an invoice', () => {
    expect(
      posOrderInvoiceName({ invoice: { name: 'INV/2019/00026' }, configId: 1, sequenceNumber: 1 }),
    ).toBe('INV/2019/00026');
    expect(posOrderInvoiceName({ invoice: null, configId: 1, sequenceNumber: 1 })).toBe('1/000001');
  });
});

describe('POS order check', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:114-124
  test('paid, posted or invoiced only', () => {
    expect(posOrderCheck({ orderState: 'paid', cancellation: false })).toEqual([]);
    expect(posOrderCheck({ orderState: 'done', cancellation: false })).toEqual([]);
    expect(posOrderCheck({ orderState: 'draft', cancellation: false })).toEqual([
      'Veri*Factu documents can only be generated for paid, posted or invoiced Point of Sale Orders.',
    ]);
    expect(posOrderCheck({ orderState: 'cancel', cancellation: true })).toHaveLength(1);
  });

  test('an invoiced order can only be cancelled', () => {
    expect(posOrderCheck({ orderState: 'invoiced', cancellation: true })).toEqual([]);
    expect(posOrderCheck({ orderState: 'invoiced', cancellation: false })).toEqual([
      'Veri*Factu documents can only be generated for invoiced Point of Sale Orders for cancellation purpose.',
    ]);
  });
});

describe('POS record values', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:126-187
  test('errors return early with only the document values', () => {
    const values = posRecordValues(input({ orderState: 'draft' }));
    expect(values).toEqual({
      cancellation: false,
      documentValues: { posOrderId: 10, companyId: 1, documentType: 'submission' },
      errors: [
        'Veri*Factu documents can only be generated for paid, posted or invoiced Point of Sale Orders.',
      ],
    });
  });

  test('a non-refund sale is simplified and F2, even with a partner', () => {
    const submission = doc({
      recordIdentifier: {
        IDEmisorFactura: 'A39200019',
        NumSerieFactura: '1/000001',
        FechaExpedicionFactura: '30-12-2024',
        ImporteTotal: '121.00',
      },
    });
    const values = posRecordValues(input({ documents: [submission] }));
    expect(values).toMatchObject({
      rejectedBefore: false,
      verifactuState: 'accepted',
      deliveryDate: false,
      description: null,
      invoiceDate: '2024-12-30',
      isSimplified: true,
      verifactuMoveType: 'invoice',
      sign: 1,
      name: '1/000001',
      invoiceType: 'F2',
      refundedDocument: null,
      substitutedDocument: null,
      substitutedDocumentReversalDocument: null,
      l10nEsApplicability: '01',
    });
    expect(values.recordIdentifier).toEqual(submission.recordIdentifier);
    expect(values.documents).toEqual([submission]);
  });

  test('a refund is an incremental correction with sign -1 and its reason (Odoo order_not_invoiced refund)', () => {
    const orderSubmission = doc({
      recordIdentifier: { IDEmisorFactura: 'A39200019', NumSerieFactura: '1/000001' },
    });
    const values = posRecordValues(
      input({
        documents: [doc({ state: 'registered_with_errors' })],
        refundedOrder: { documents: [orderSubmission], invoiceDocuments: null },
        refundReason: 'R5',
        sequenceNumber: 2,
        dateOrder: '2025-01-01 00:00:00',
      }),
    );
    expect(values).toMatchObject({
      isSimplified: true,
      verifactuMoveType: 'correction_incremental',
      sign: -1,
      invoiceType: 'R5',
      name: '1/000002',
      refundedDocument: orderSubmission,
    });
  });

  test('the refunded document comes from the refunded order invoice when invoiced', () => {
    const orderSubmission = doc();
    const invoiceSubmission = doc({ recordIdentifier: { IDEmisorFactura: 'B' } });
    const values = posRecordValues(
      input({
        refundedOrder: { documents: [orderSubmission], invoiceDocuments: [invoiceSubmission] },
        refundReason: 'R2',
      }),
    );
    expect(values.refundedDocument).toBe(invoiceSubmission);
    expect(values.isSimplified).toBe(false);
    expect(values.invoiceType).toBe('R2');
  });

  test('rejected_before only looks at the last document of the requested type', () => {
    const documents = [doc({ state: 'accepted' }), doc({ state: 'rejected' })];
    expect(posRecordValues(input({ documents })).rejectedBefore).toBe(false);
    expect(posRecordValues(input({ documents: [doc({ state: 'rejected' })] })).rejectedBefore).toBe(
      true,
    );
    const cancellation = doc({ documentType: 'cancellation', state: 'rejected' });
    expect(
      posRecordValues(input({ documents: [doc({ state: 'accepted' }), cancellation] }))
        .rejectedBefore,
    ).toBe(false);
    expect(
      posRecordValues(input({ documents: [cancellation], cancellation: true })).rejectedBefore,
    ).toBe(true);
  });
});
