// Odoo 20 source: odoo-old/addons/pos_razorpay (pinned 67611077d3ee).
import { describe, expect, test } from 'bun:test';

import {
  RAZORPAY_ADD_LINE_BLOCKED_MESSAGE,
  RAZORPAY_GMT55_OFFSET_MS,
  RAZORPAY_INACTIVITY_TIMEOUT_MS,
  RAZORPAY_NEGATIVE_AMOUNT_ERROR,
  RAZORPAY_PARTIAL_REFUND_PENDING_ERROR,
  RAZORPAY_POLL_TIMEOUT_MS,
  RAZORPAY_ALREADY_REFUNDED_ERROR,
  RAZORPAY_ALREADY_VOIDED_ERROR,
  RAZORPAY_QUEUE_MESSAGE,
  RAZORPAY_REFERENCE_MISMATCH_ERROR,
  buildRazorpayReferenceHashInput,
  buildRazorpayReferenceId,
  canProcessRazorpayPayment,
  computeRazorpayRefundLineAmount,
  decideRazorpayRefundAction,
  formatRazorpayUtcIso,
  hashRazorpayReference,
  isRazorpayReferenceMatch,
  planRazorpayAutoRefundLines,
  razorpayCreatedTimeToUtcMs,
  razorpayRefundErrorMessage,
  selectRazorpayRefundOriginalLine,
  shouldBlockNewRazorpayRefundLine,
} from '../index';

describe('refund decisions (payment_razorpay.js)', () => {
  test('settled authorized -> refund; pending authorized full amount -> void', () => {
    expect(
      decideRazorpayRefundAction({
        paymentSettlementStatus: 'SETTLED',
        paymentStatus: 'AUTHORIZED',
        amount: 10,
        originalAmount: 10,
      }),
    ).toEqual({ kind: 'refund' });
    expect(
      decideRazorpayRefundAction({
        paymentSettlementStatus: 'PENDING',
        paymentStatus: 'AUTHORIZED',
        amount: 10,
        originalAmount: 10,
      }),
    ).toEqual({ kind: 'void' });
  });

  test('pending partial refund is blocked', () => {
    const action = decideRazorpayRefundAction({
      paymentSettlementStatus: 'PENDING',
      paymentStatus: 'AUTHORIZED',
      amount: 5,
      originalAmount: 10,
    });
    expect(action).toEqual({ kind: 'error', code: 'partial_pending' });
    expect(razorpayRefundErrorMessage(action)).toBe(RAZORPAY_PARTIAL_REFUND_PENDING_ERROR);
  });

  test('already voided/refunded are rejected', () => {
    expect(
      razorpayRefundErrorMessage(
        decideRazorpayRefundAction({
          paymentSettlementStatus: 'SETTLED',
          paymentStatus: 'VOIDED',
          amount: 1,
          originalAmount: 1,
        }),
      ),
    ).toBe(RAZORPAY_ALREADY_VOIDED_ERROR);
    expect(
      razorpayRefundErrorMessage(
        decideRazorpayRefundAction({
          paymentSettlementStatus: 'SETTLED',
          paymentStatus: 'AUTHORIZED_REFUNDED',
          amount: 1,
          originalAmount: 1,
        }),
      ),
    ).toBe(RAZORPAY_ALREADY_REFUNDED_ERROR);
  });

  test('selects unused original razorpay line and computes refund amount', () => {
    const selected = selectRazorpayRefundOriginalLine(
      [
        { transactionId: 't1', paymentProvider: 'razorpay', amount: 100 },
        { transactionId: 't2', paymentProvider: 'razorpay', amount: 50 },
      ],
      ['t1'],
    );
    expect(selected?.transactionId).toBe('t2');
    expect(computeRazorpayRefundLineAmount(200, 50)).toBe(-50);
    expect(computeRazorpayRefundLineAmount(30, 50)).toBe(-30);
  });

  test('blocks new refund line when conditions are not met', () => {
    expect(
      shouldBlockNewRazorpayRefundLine({
        hasRefundedOrder: false,
        currentDue: -1,
        hasAvailableOriginalLine: true,
      }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({
        hasRefundedOrder: true,
        currentDue: 0,
        hasAvailableOriginalLine: true,
      }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({
        hasRefundedOrder: true,
        currentDue: -1,
        hasAvailableOriginalLine: false,
      }),
    ).toBe(true);
    expect(
      shouldBlockNewRazorpayRefundLine({
        hasRefundedOrder: true,
        currentDue: -1,
        hasAvailableOriginalLine: true,
      }),
    ).toBe(false);
    expect(RAZORPAY_ADD_LINE_BLOCKED_MESSAGE).toContain('not allowed');
  });

  test('auto refund plan copies all lines when totals match, else fills razorpay then others', () => {
    const lines = [
      { paymentMethodId: 1, paymentProvider: 'razorpay', amount: 70 },
      { paymentMethodId: 2, paymentProvider: 'cash', amount: 30 },
    ];
    expect(
      planRazorpayAutoRefundLines({
        refundedTotal: 100,
        currentTotalDue: -100,
        refundedPaymentLines: lines,
      }),
    ).toEqual([
      { paymentMethodId: 1, amount: -70 },
      { paymentMethodId: 2, amount: -30 },
    ]);

    expect(
      planRazorpayAutoRefundLines({
        refundedTotal: 100,
        currentTotalDue: -50,
        refundedPaymentLines: lines,
      }),
    ).toEqual([{ paymentMethodId: 1, amount: -50 }]);

    expect(
      planRazorpayAutoRefundLines({
        refundedTotal: 100,
        currentTotalDue: -90,
        refundedPaymentLines: lines,
      }),
    ).toEqual([
      { paymentMethodId: 1, amount: -70 },
      { paymentMethodId: 2, amount: -20 },
    ]);
  });
});

describe('reference and time helpers (payment_razorpay.js)', () => {
  test('reference hash input and sha1 match Odoo composition', () => {
    const input = {
      configId: 1,
      orderUuid: 'abc',
      paymentMethodId: 2,
      currencyName: 'INR',
      amount: 10,
      sequenceNumber: 1,
    };
    const hashInput = buildRazorpayReferenceHashInput(input);
    expect(hashInput).toBe('1/abc/2/INR/10/1');
    const hash = hashRazorpayReference(hashInput);
    expect(hash).toBe(buildRazorpayReferenceId(input));
    expect(hash).toHaveLength(40);
    expect(hash).toMatch(/^[0-9a-f]+$/);
  });

  test('reference mismatch and negative amount guards', () => {
    expect(isRazorpayReferenceMatch('a', 'a')).toBe(true);
    expect(isRazorpayReferenceMatch('a', 'b')).toBe(false);
    expect(isRazorpayReferenceMatch(undefined, undefined)).toBe(true);
    expect(RAZORPAY_REFERENCE_MISMATCH_ERROR).toBe('Reference number mismatched');

    expect(canProcessRazorpayPayment(-1, false)).toBe(false);
    expect(canProcessRazorpayPayment(-1, true)).toBe(true);
    expect(canProcessRazorpayPayment(1, false)).toBe(true);
    expect(RAZORPAY_NEGATIVE_AMOUNT_ERROR).toContain('negative amount');
  });

  test('GMT+5:30 offset conversion and timeouts', () => {
    expect(RAZORPAY_GMT55_OFFSET_MS).toBe(19_800_000);
    expect(razorpayCreatedTimeToUtcMs(19_800_000)).toBe(0);
    expect(formatRazorpayUtcIso(19_800_000)).toBe('1970-01-01T00:00:00.000Z');
    expect(RAZORPAY_POLL_TIMEOUT_MS).toBe(10_000);
    expect(RAZORPAY_INACTIVITY_TIMEOUT_MS).toBe(90_000);
    expect(RAZORPAY_QUEUE_MESSAGE).toContain('queued');
  });
});
