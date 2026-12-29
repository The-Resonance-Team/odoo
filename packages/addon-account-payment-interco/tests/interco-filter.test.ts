import { describe, expect, test } from 'bun:test';

import {
  isInboundMoveType,
  isIntercoMove,
  isInvoiceMoveType,
  isOutboundMoveType,
  isPurchaseDocumentType,
  isSaleDocumentType,
  selectClearingPaymentIds,
  type IntercoCompanyFacts,
  type IntercoMoveFacts,
  type IntercoPaymentFacts,
} from '@odoo/addon-account-payment-interco';

// Source: odoo-old/addons/account_payment_interco/models/account_move.py:9-38
// (Odoo 20 @ 67611077d3ee). The scenarios mirror tests/test_interco_clearing.py:
// one company's invoice paid by another company's payment.

function company(overrides: Partial<IntercoCompanyFacts> = {}): IntercoCompanyFacts {
  return { id: 1, clearingJournalId: 10, payableId: 20, receivableId: 30, ...overrides };
}

function payment(overrides: Partial<IntercoPaymentFacts> = {}): IntercoPaymentFacts {
  return { state: 'in_process', company: company({ id: 2 }), ...overrides };
}

function move(overrides: Partial<IntercoMoveFacts> = {}): IntercoMoveFacts {
  return {
    moveType: 'out_invoice',
    paymentState: 'not_paid',
    company: company(),
    payments: [payment()],
    ...overrides,
  };
}

describe('account.move type predicates (account_move.py:7387-7422)', () => {
  test('invoices are sale and purchase documents without receipts', () => {
    expect(isSaleDocumentType('out_invoice')).toBe(true);
    expect(isPurchaseDocumentType('in_refund')).toBe(true);
    expect(isInvoiceMoveType('out_invoice')).toBe(true);
    expect(isInvoiceMoveType('in_receipt')).toBe(false);
    expect(isInvoiceMoveType('entry')).toBe(false);
  });

  test('inbound and outbound include receipts by default', () => {
    expect(isInboundMoveType('out_invoice')).toBe(true);
    expect(isInboundMoveType('in_refund')).toBe(true);
    expect(isInboundMoveType('out_receipt')).toBe(true);
    expect(isInboundMoveType('in_invoice')).toBe(false);
    expect(isOutboundMoveType('in_invoice')).toBe(true);
    expect(isOutboundMoveType('in_receipt')).toBe(true);
    expect(isOutboundMoveType('out_invoice')).toBe(false);
  });
});

describe('_interco_filter_moves (account_move.py:9-30)', () => {
  test('an inbound sale invoice paid by another company', () => {
    expect(isIntercoMove(move())).toBe(true);
  });

  test('an outbound purchase bill paid by another company', () => {
    expect(isIntercoMove(move({ moveType: 'in_invoice' }))).toBe(true);
  });

  test('credit notes keep their direction', () => {
    expect(isIntercoMove(move({ moveType: 'out_refund' }))).toBe(true);
    expect(isIntercoMove(move({ moveType: 'in_refund' }))).toBe(true);
  });

  test('in_payment still waits for clearing', () => {
    expect(isIntercoMove(move({ paymentState: 'in_payment' }))).toBe(true);
  });

  test('a payment from the move company itself is not intercompany', () => {
    expect(isIntercoMove(move({ payments: [payment({ company: company() })] }))).toBe(false);
  });

  test('one payment from the move company disqualifies the others', () => {
    expect(isIntercoMove(move({ payments: [payment(), payment({ company: company() })] }))).toBe(
      false,
    );
  });

  test('an already paid invoice is not waiting', () => {
    expect(isIntercoMove(move({ paymentState: 'paid' }))).toBe(false);
  });

  test('a non-invoice move is filtered', () => {
    expect(isIntercoMove(move({ moveType: 'entry' }))).toBe(false);
  });

  test('the move company needs a clearing journal', () => {
    expect(isIntercoMove(move({ company: company({ clearingJournalId: null }) }))).toBe(false);
  });

  test('the payment company needs a clearing journal', () => {
    expect(
      isIntercoMove(
        move({ payments: [payment({ company: company({ id: 2, clearingJournalId: null }) })] }),
      ),
    ).toBe(false);
  });

  test('the payment must be in process or paid', () => {
    expect(isIntercoMove(move({ payments: [payment({ state: 'authorized' })] }))).toBe(false);
    expect(isIntercoMove(move({ payments: [payment({ state: 'draft' })] }))).toBe(false);
    expect(isIntercoMove(move({ payments: [payment({ state: 'paid' })] }))).toBe(true);
  });

  test('no payment at all is filtered', () => {
    expect(isIntercoMove(move({ payments: [] }))).toBe(false);
  });

  test('an inbound move needs its receivable and the payer payable', () => {
    expect(isIntercoMove(move({ company: company({ receivableId: null }) }))).toBe(false);
    expect(
      isIntercoMove(
        move({ payments: [payment({ company: company({ id: 2, payableId: null }) })] }),
      ),
    ).toBe(false);
  });

  test('an outbound move needs its payable and the payer receivable', () => {
    expect(
      isIntercoMove(move({ moveType: 'in_invoice', company: company({ payableId: null }) })),
    ).toBe(false);
    expect(
      isIntercoMove(
        move({
          moveType: 'in_invoice',
          payments: [payment({ company: company({ id: 2, receivableId: null }) })],
        }),
      ),
    ).toBe(false);
  });
});

describe('_post payment selection (account_move.py:37-38)', () => {
  test('only authorized and done transactions contribute', () => {
    expect(
      selectClearingPaymentIds([
        { state: 'draft', paymentId: 1 },
        { state: 'authorized', paymentId: 2 },
        { state: 'done', paymentId: 3 },
        { state: 'cancel', paymentId: 4 },
      ]),
    ).toEqual([2, 3]);
  });

  test('a payment shared by transactions is kept once, in order', () => {
    expect(
      selectClearingPaymentIds([
        { state: 'done', paymentId: 5 },
        { state: 'authorized', paymentId: 5 },
        { state: 'done', paymentId: 1 },
      ]),
    ).toEqual([5, 1]);
  });

  test('transactions without a payment are skipped', () => {
    expect(selectClearingPaymentIds([{ state: 'done', paymentId: null }])).toEqual([]);
  });
});
