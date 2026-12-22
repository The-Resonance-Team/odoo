import { describe, expect, test } from 'bun:test';

import {
  invoiceGenerationPlan,
  invoiceVerifactuValues,
  marksAfterPayment,
  prepareInvoiceVals,
  savedOrderError,
  sequenceNumberAllowed,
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

describe('_process_saved_order checks', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:204-219
  test('nothing is checked without Veri*Factu', () => {
    expect(
      savedOrderError({
        verifactuRequired: false,
        toInvoice: false,
        amountTotal: 9999,
        simplifiedInvoiceLimit: 400,
        refundedOrder: true,
        refundReason: null,
        partnerId: null,
        simplifiedPartnerId: null,
      }),
    ).toBeNull();
  });

  test('a non-invoiced order above the simplified invoice limit must be invoiced', () => {
    // Odoo 20 test_error_above_simplified_limit
    const base = {
      verifactuRequired: true,
      toInvoice: false,
      amountTotal: 1210,
      simplifiedInvoiceLimit: 400,
      refundedOrder: false,
      refundReason: null,
      partnerId: null,
      simplifiedPartnerId: null,
    };
    expect(savedOrderError(base)).toBe(
      'The order needs to be invoiced since its total amount is above 400.0€.',
    );
    expect(savedOrderError({ ...base, amountTotal: 400 })).toBeNull();
    expect(savedOrderError({ ...base, toInvoice: true })).toBeNull();
  });

  test('a refund needs a reason, and a partner unless R5', () => {
    const base = {
      verifactuRequired: true,
      toInvoice: false,
      amountTotal: 121,
      simplifiedInvoiceLimit: 400,
      refundedOrder: true,
      refundReason: 'R2' as const,
      partnerId: null,
      simplifiedPartnerId: null,
    };
    expect(savedOrderError({ ...base, refundReason: null })).toBe(
      'You have to specify a refund reason.',
    );
    expect(savedOrderError(base)).toBe(
      'A partner has to be specified for the selected Veri*Factu Refund Reason.',
    );
    expect(savedOrderError({ ...base, refundReason: 'R5' })).toBeNull();
    expect(savedOrderError({ ...base, partnerId: 'partner_1' })).toBeNull();
    expect(
      savedOrderError({
        ...base,
        partnerId: 'partner_simplified',
        simplifiedPartnerId: 'partner_simplified',
      }),
    ).toBe('A partner has to be specified for the selected Veri*Factu Refund Reason.');
  });
});

describe('_prepare_invoice_vals', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:265-276
  test('no override without Veri*Factu', () => {
    expect(
      prepareInvoiceVals({ verifactuRequired: false, orderCount: 2, refundReason: null }),
    ).toBeNull();
  });

  test('consolidation is refused', () => {
    // Odoo 20 test_consolidated_invoice_for_multiple_orders
    expect(
      prepareInvoiceVals({ verifactuRequired: true, orderCount: 2, refundReason: null }),
    ).toEqual({
      error: 'With Veri*Factu enabled, POS orders cannot be consolidated into one invoice.',
    });
  });

  test('the refund reason is kept, a regular sale is forced to F1', () => {
    // Odoo 20 test_order_invoiced_simplified (the invoice is F1, not simplified)
    expect(
      prepareInvoiceVals({ verifactuRequired: true, orderCount: 1, refundReason: null }),
    ).toEqual({
      invoiceType: 'F1',
    });
    expect(
      prepareInvoiceVals({ verifactuRequired: true, orderCount: 1, refundReason: 'R2' }),
    ).toEqual({
      invoiceType: 'R2',
    });
  });
});

describe('invoice generation plan', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:229-263
  const base = {
    verifactuRequired: true,
    waitingDocuments: false,
    verifactuState: null,
    refundedOrder: false,
    refundReason: null,
    invoice: { required: true, hasDocuments: false },
  } as const;

  test('no plan without Veri*Factu', () => {
    expect(invoiceGenerationPlan({ ...base, verifactuRequired: false })).toEqual({
      error: null,
      createCancellation: false,
      reassertInvoiceType: null,
      createInvoiceDocuments: false,
      triggerNextBatch: false,
    });
  });

  test('a waiting document blocks invoicing', () => {
    expect(invoiceGenerationPlan({ ...base, waitingDocuments: true })).toMatchObject({
      error:
        'The order can not be invoiced. It is waiting to send a Veri*Factu record to the AEAT already.',
      createCancellation: false,
      createInvoiceDocuments: false,
      triggerNextBatch: false,
    });
  });

  test('an accepted order document is cancelled before the invoice document is created', () => {
    // Odoo 20 test_invoice_later_sent
    expect(invoiceGenerationPlan({ ...base, verifactuState: 'accepted' })).toMatchObject({
      createCancellation: true,
      createInvoiceDocuments: true,
      triggerNextBatch: true,
    });
    expect(
      invoiceGenerationPlan({ ...base, verifactuState: 'registered_with_errors' })
        .createCancellation,
    ).toBe(true);
  });

  test('only accepted/registered documents are cancelled', () => {
    for (const state of ['rejected', 'invalid', 'cancelled', null] as const) {
      expect(invoiceGenerationPlan({ ...base, verifactuState: state }).createCancellation).toBe(
        false,
      );
    }
  });

  test('an invoice with documents or without Veri*Factu does nothing', () => {
    expect(
      invoiceGenerationPlan({ ...base, invoice: { required: true, hasDocuments: true } })
        .triggerNextBatch,
    ).toBe(false);
    expect(
      invoiceGenerationPlan({ ...base, invoice: { required: false, hasDocuments: false } })
        .triggerNextBatch,
    ).toBe(false);
  });

  test('the refund reason is reasserted on the invoice', () => {
    expect(
      invoiceGenerationPlan({ ...base, refundedOrder: true, refundReason: 'R2' })
        .reassertInvoiceType,
    ).toBe('R2');
    expect(invoiceGenerationPlan({ ...base, refundedOrder: true }).reassertInvoiceType).toBeNull();
    expect(invoiceGenerationPlan({ ...base, refundReason: 'R2' }).reassertInvoiceType).toBeNull();
  });
});

describe('action_pos_order_paid', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:221-227
  test('a Veri*Factu order that is not invoiced marks a document for the next batch', () => {
    expect(marksAfterPayment({ verifactuRequired: true, toInvoice: false })).toBe(true);
    expect(marksAfterPayment({ verifactuRequired: true, toInvoice: true })).toBe(false);
    expect(marksAfterPayment({ verifactuRequired: false, toInvoice: false })).toBe(false);
  });
});

describe('_update_sequence_number', () => {
  // l10n_es_edi_verifactu_pos/models/pos_order.py:286-289
  test('the sequence is kept for Veri*Factu orders that will be invoiced', () => {
    // Odoo 20 test_order_invoiced_not_simplified asserts sequence_number 0
    expect(sequenceNumberAllowed({ verifactuRequired: true, toInvoice: true })).toBe(false);
    expect(sequenceNumberAllowed({ verifactuRequired: true, toInvoice: false })).toBe(true);
    expect(sequenceNumberAllowed({ verifactuRequired: false, toInvoice: true })).toBe(true);
  });
});

describe('account.move record values extension', () => {
  // l10n_es_edi_verifactu_pos/models/account_move.py:7-17
  test('no refunded document override when the invoice reverses an entry', () => {
    expect(
      invoiceVerifactuValues({
        hasReversedEntry: true,
        refundedOrderDocuments: [doc()],
        posDocuments: [],
      }),
    ).toEqual({});
  });

  test('the refunded order last submission and the simplified flag', () => {
    const refunded = doc();
    const simplified = doc({ invoiceType: 'F2' });
    expect(
      invoiceVerifactuValues({
        hasReversedEntry: false,
        refundedOrderDocuments: [refunded],
        posDocuments: [simplified],
      }),
    ).toEqual({ refundedDocument: refunded, wasSimplifiedInvoice: true });
    expect(
      invoiceVerifactuValues({
        hasReversedEntry: false,
        refundedOrderDocuments: null,
        posDocuments: [doc({ invoiceType: 'F1' })],
      }),
    ).toEqual({ wasSimplifiedInvoice: false });
  });
});
