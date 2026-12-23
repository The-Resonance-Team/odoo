import { describe, expect, test } from 'bun:test';

import {
  baseLineShouldBeNegated,
  isPosConsolidatedInvoice,
  isPosConsolidatedInvoiceRefund,
} from '@odoo/addon-l10n-my-edi-pos';

describe('isPosConsolidatedInvoice (myinvois_document_pos.py:136-146)', () => {
  test('a PoS-linked document is consolidated even with one order', () => {
    expect(isPosConsolidatedInvoice(false, 1)).toBe(true);
  });

  test('the base decision is kept without PoS orders', () => {
    expect(isPosConsolidatedInvoice(true, 0)).toBe(true);
    expect(isPosConsolidatedInvoice(false, 0)).toBe(false);
  });
});

describe('isPosConsolidatedInvoiceRefund (myinvois_document_pos.py:148-157)', () => {
  const base = {
    base: true,
    invoiceIds: [10],
    invoiceIsRefund: true,
    invoicePosOrderCount: 1,
  } as const;

  test('a PoS refund is consolidated when the refunded order has an active invoice', () => {
    expect(
      isPosConsolidatedInvoiceRefund({
        ...base,
        refundedOrderActiveConsolidatedInvoice: [{ id: 3 }],
      }),
    ).toBe(true);
  });

  test('Odoo replaces the base result in that branch instead of OR-ing it', () => {
    expect(
      isPosConsolidatedInvoiceRefund({ ...base, refundedOrderActiveConsolidatedInvoice: [] }),
    ).toBe(false);
  });

  test('a non-refund document keeps the base result', () => {
    expect(
      isPosConsolidatedInvoiceRefund({
        ...base,
        invoiceIsRefund: false,
        refundedOrderActiveConsolidatedInvoice: [],
      }),
    ).toBe(true);
  });

  test('a document without PoS orders keeps the base result', () => {
    expect(
      isPosConsolidatedInvoiceRefund({
        ...base,
        invoicePosOrderCount: 0,
        base: false,
        refundedOrderActiveConsolidatedInvoice: [{ id: 3 }],
      }),
    ).toBe(false);
  });

  test('several invoice ids are not a single refund document', () => {
    expect(
      isPosConsolidatedInvoiceRefund({
        ...base,
        invoiceIds: [10, 11],
        base: false,
        refundedOrderActiveConsolidatedInvoice: [{ id: 3 }],
      }),
    ).toBe(false);
  });
});

describe('baseLineShouldBeNegated (myinvois_document_pos.py:249-255)', () => {
  test('a PoS order line is negated exactly when it is a refund', () => {
    expect(
      baseLineShouldBeNegated({ recordModel: 'pos.order.line', isRefund: true, baseValue: false }),
    ).toBe(true);
    expect(
      baseLineShouldBeNegated({ recordModel: 'pos.order.line', isRefund: false, baseValue: true }),
    ).toBe(false);
  });

  test('another record keeps the base decision', () => {
    expect(
      baseLineShouldBeNegated({
        recordModel: 'account.move.line',
        isRefund: true,
        baseValue: false,
      }),
    ).toBe(false);
    expect(baseLineShouldBeNegated({ recordModel: null, baseValue: true })).toBe(true);
  });
});
