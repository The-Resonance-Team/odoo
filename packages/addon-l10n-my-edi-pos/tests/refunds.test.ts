import { describe, expect, test } from 'bun:test';

import {
  CANNOT_INVOICE_REFUND_MESSAGE,
  CONSOLIDATED_ORDER_INVOICE_MESSAGE,
  MISSING_IDENTIFICATION_MESSAGE,
  MISSING_TIN_MESSAGE,
  MUST_INVOICE_REFUND_MESSAGE,
  posOrderInvoiceError,
  posRefundDetails,
  processOrderRefundDecision,
  type RefundedOrderSnapshot,
} from '@odoo/addon-l10n-my-edi-pos';

const submittedMove: RefundedOrderSnapshot = { isSinglyInvoiced: true, accountMoveState: 'valid' };
const submittedConsolidated: RefundedOrderSnapshot = {
  isSinglyInvoiced: false,
  activeConsolidatedInvoice: { id: 5, state: 'in_progress' },
};
const unsentConsolidated: RefundedOrderSnapshot = {
  isSinglyInvoiced: false,
  activeConsolidatedInvoice: { id: 5, state: null },
};

describe('processOrderRefundDecision (pos_order.py:53-90)', () => {
  test('nothing is checked when the company does not use MyInvois EDI', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: false,
        toInvoice: false,
        refundedOrders: [submittedMove],
      }),
    ).toEqual({ error: null, consolidatedInvoiceId: null });
  });

  test('nothing is checked without refunded orders', () => {
    expect(
      processOrderRefundDecision({ ediEnabled: true, toInvoice: true, refundedOrders: [] }),
    ).toEqual({ error: null, consolidatedInvoiceId: null });
  });

  test('a submitted order must be invoiced when refunded', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: false,
        refundedOrders: [submittedMove],
      }),
    ).toEqual({ error: MUST_INVOICE_REFUND_MESSAGE, consolidatedInvoiceId: null });
  });

  test('a submitted consolidated invoice counts as submitted', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: false,
        refundedOrders: [submittedConsolidated],
      }).error,
    ).toBe(MUST_INVOICE_REFUND_MESSAGE);
  });

  test('an unsubmitted order cannot be invoiced when refunded', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: true,
        refundedOrders: [{ isSinglyInvoiced: true, accountMoveState: null }],
      }).error,
    ).toBe(CANNOT_INVOICE_REFUND_MESSAGE);
  });

  test('a refund of an unsent consolidated invoice is linked to it', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: false,
        refundedOrders: [unsentConsolidated],
      }),
    ).toEqual({ error: null, consolidatedInvoiceId: 5 });
  });

  test('an invoiced refund of a submitted order is accepted', () => {
    expect(
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: true,
        refundedOrders: [submittedMove],
      }),
    ).toEqual({ error: null, consolidatedInvoiceId: null });
  });

  test('rejected counts as submitted, invalid and cancelled do not', () => {
    const decision = (state: 'rejected' | 'invalid' | 'cancelled') =>
      processOrderRefundDecision({
        ediEnabled: true,
        toInvoice: false,
        refundedOrders: [{ isSinglyInvoiced: true, accountMoveState: state }],
      }).error;
    expect(decision('rejected')).toBe(MUST_INVOICE_REFUND_MESSAGE);
    expect(decision('invalid')).toBeNull();
    expect(decision('cancelled')).toBeNull();
  });

  test('the first failing refunded order wins', () => {
    const decision = processOrderRefundDecision({
      ediEnabled: true,
      toInvoice: false,
      refundedOrders: [unsentConsolidated, submittedMove],
    });
    expect(decision).toEqual({ error: MUST_INVOICE_REFUND_MESSAGE, consolidatedInvoiceId: 5 });
  });

  test('the last linked consolidated invoice wins', () => {
    const decision = processOrderRefundDecision({
      ediEnabled: true,
      toInvoice: false,
      refundedOrders: [
        unsentConsolidated,
        { isSinglyInvoiced: false, activeConsolidatedInvoice: { id: 6, state: null } },
      ],
    });
    expect(decision).toEqual({ error: null, consolidatedInvoiceId: 6 });
  });
});

describe('posOrderInvoiceError (pos_order.py:92-130)', () => {
  const partner = {
    identificationType: 'BRN',
    identificationNumber: '202001234567',
    tin: 'C2584563200',
  };

  test('an order in a consolidated invoice cannot be invoiced separately', () => {
    expect(posOrderInvoiceError([{ activeConsolidatedInvoice: { id: 1 }, partner }])).toBe(
      CONSOLIDATED_ORDER_INVOICE_MESSAGE,
    );
  });

  test('the partner checks are skipped when refunding a submitted consolidated invoice', () => {
    expect(
      posOrderInvoiceError([
        {
          refundedOrderActiveConsolidatedInvoice: { state: 'valid' },
          partner: { identificationType: null, identificationNumber: null, tin: null },
        },
      ]),
    ).toBeNull();
  });

  test('a refunded consolidated invoice still validating skips the checks too', () => {
    expect(
      posOrderInvoiceError([
        {
          refundedOrderActiveConsolidatedInvoice: { state: 'in_progress' },
          partner: { tin: null },
        },
      ]),
    ).toBeNull();
  });

  test('a cancelled refunded invoice does not skip the checks', () => {
    expect(
      posOrderInvoiceError([
        {
          refundedOrderActiveConsolidatedInvoice: { state: 'cancelled' },
          partner: { identificationType: 'BRN', identificationNumber: '1', tin: null },
        },
      ]),
    ).toBe(MISSING_TIN_MESSAGE);
  });

  test('the identification type and number are required', () => {
    expect(posOrderInvoiceError([{ partner: { tin: 'C1' } }])).toBe(MISSING_IDENTIFICATION_MESSAGE);
    expect(posOrderInvoiceError([{ partner: { identificationType: 'BRN', tin: 'C1' } }])).toBe(
      MISSING_IDENTIFICATION_MESSAGE,
    );
  });

  test('the TIN is required', () => {
    expect(
      posOrderInvoiceError([{ partner: { identificationType: 'BRN', identificationNumber: '1' } }]),
    ).toBe(MISSING_TIN_MESSAGE);
  });

  test('a complete partner passes', () => {
    expect(posOrderInvoiceError([{ partner }])).toBeNull();
  });

  test('the first failing order wins', () => {
    expect(
      posOrderInvoiceError([{ partner }, { activeConsolidatedInvoice: { id: 1 }, partner }]),
    ).toBe(CONSOLIDATED_ORDER_INVOICE_MESSAGE);
  });
});

describe('posRefundDetails (account_edi_xml_ubl_my.py:41-58)', () => {
  const base = { isRefund: false, refundedDocuments: [{ id: 1 }] };

  test('a document without PoS orders keeps the base details', () => {
    expect(
      posRefundDetails({
        invoicePosOrderCount: 0,
        refundedOrderActiveConsolidatedInvoice: [],
        base,
      }),
    ).toBe(base);
  });

  test('a PoS document is a refund of the refunded order active invoice', () => {
    expect(
      posRefundDetails({
        invoicePosOrderCount: 1,
        refundedOrderActiveConsolidatedInvoice: [{ id: 7 }],
        base,
      }),
    ).toEqual({ isRefund: true, refundedDocuments: [{ id: 7 }] });
  });

  test('no active invoice gives no refunded document', () => {
    expect(
      posRefundDetails({
        invoicePosOrderCount: 1,
        refundedOrderActiveConsolidatedInvoice: [],
        base,
      }),
    ).toEqual({ isRefund: true, refundedDocuments: [] });
  });
});
