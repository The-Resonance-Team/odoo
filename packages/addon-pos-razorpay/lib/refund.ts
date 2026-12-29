// Pure ports of pos_razorpay refund/payment decision logic from the Odoo 20
// JS payment interface and payment screen (odoo-old/addons/pos_razorpay/static/src,
// pinned 67611077d3ee).

import type { OpaqueId } from './types';

export type RazorpayRefundAction =
  | { readonly kind: 'refund' }
  | { readonly kind: 'void' }
  | {
      readonly kind: 'error';
      readonly code: 'partial_pending' | 'already_voided' | 'already_refunded' | 'unknown';
    };

export const RAZORPAY_PARTIAL_REFUND_PENDING_ERROR =
  'A partial refund is not allowed because the transaction has not yet been settled.';
export const RAZORPAY_ALREADY_VOIDED_ERROR =
  'Related transaction has already been voided. Please try using another payment method.';
export const RAZORPAY_ALREADY_REFUNDED_ERROR =
  'Related transaction has already been Refunded. Please try using another payment method.';

/**
 * _processRazorpay refund branch (payment_razorpay.js:190-238): decide whether
 * to issue a refund or a void from the original transaction status, or reject.
 */
export function decideRazorpayRefundAction(input: {
  readonly paymentSettlementStatus: string | undefined;
  readonly paymentStatus: string | undefined;
  readonly amount: number;
  readonly originalAmount: number;
}): RazorpayRefundAction {
  const { paymentSettlementStatus, paymentStatus, amount, originalAmount } = input;
  if (paymentSettlementStatus === 'SETTLED' && paymentStatus === 'AUTHORIZED') {
    return { kind: 'refund' };
  }
  if (paymentSettlementStatus === 'PENDING' && paymentStatus === 'AUTHORIZED') {
    if (Math.abs(amount) < originalAmount) {
      return { kind: 'error', code: 'partial_pending' };
    }
    return { kind: 'void' };
  }
  if (paymentSettlementStatus === 'SETTLED' && paymentStatus === 'VOIDED') {
    return { kind: 'error', code: 'already_voided' };
  }
  if (paymentSettlementStatus === 'SETTLED' && paymentStatus === 'AUTHORIZED_REFUNDED') {
    return { kind: 'error', code: 'already_refunded' };
  }
  return { kind: 'error', code: 'unknown' };
}

export function razorpayRefundErrorMessage(action: RazorpayRefundAction): string | null {
  if (action.kind !== 'error') return null;
  switch (action.code) {
    case 'partial_pending':
      return RAZORPAY_PARTIAL_REFUND_PENDING_ERROR;
    case 'already_voided':
      return RAZORPAY_ALREADY_VOIDED_ERROR;
    case 'already_refunded':
      return RAZORPAY_ALREADY_REFUNDED_ERROR;
    case 'unknown':
      return null;
  }
}

export interface RazorpayRefundCandidate {
  readonly transactionId: string | null | undefined;
  readonly paymentProvider: string;
  readonly amount: number;
}

/**
 * Payment screen addNewPaymentLine (payment_screen.js:35-49): for a Razorpay
 * refund, pick the first original Razorpay payment line whose transaction id has
 * not already been used by the current order's payments.
 */
export function selectRazorpayRefundOriginalLine<T extends RazorpayRefundCandidate>(
  refundedPaymentLines: readonly T[],
  usedTransactionIds: readonly (string | null | undefined)[],
): T | null {
  const used = new Set(usedTransactionIds.filter((id): id is string => id != null));
  for (const line of refundedPaymentLines) {
    if (line.paymentProvider !== 'razorpay') continue;
    const tx = line.transactionId ?? null;
    if (tx != null && used.has(tx)) continue;
    return line;
  }
  return null;
}

/**
 * Payment screen addNewPaymentLine (payment_screen.js:64-73): the new refund
 * line amount is the negative of min(abs(new line amount), original amount).
 */
export function computeRazorpayRefundLineAmount(
  lineAmount: number,
  originalAmount: number,
): number {
  return -Math.min(Math.abs(lineAmount), originalAmount);
}

export const RAZORPAY_ADD_LINE_BLOCKED_MESSAGE =
  'Adding a new Razorpay payment line is not allowed under the current conditions.';

export function shouldBlockNewRazorpayRefundLine(input: {
  readonly hasRefundedOrder: boolean;
  readonly currentDue: number;
  readonly hasAvailableOriginalLine: boolean;
}): boolean {
  if (!input.hasRefundedOrder) return true;
  if (!input.hasAvailableOriginalLine) return true;
  if (input.currentDue === 0) return true;
  return false;
}

export interface RazorpayAutoRefundLine<TId extends OpaqueId = OpaqueId> {
  readonly paymentMethodId: TId;
  readonly paymentProvider: string;
  readonly amount: number;
}

/**
 * pos_store.pay (pos_store.js:16-71): when refunding against a Razorpay terminal,
 * auto-add payment lines from the refunded order. If totals match exactly, copy
 * every original line. Otherwise add razorpay lines up to current due, then
 * non-razorpay lines for any remaining due.
 */
export function planRazorpayAutoRefundLines<TId extends OpaqueId>(input: {
  readonly refundedTotal: number;
  readonly currentTotalDue: number;
  readonly refundedPaymentLines: readonly RazorpayAutoRefundLine<TId>[];
}): Array<{ readonly paymentMethodId: TId; readonly amount: number }> {
  const { refundedTotal, currentTotalDue, refundedPaymentLines } = input;
  const plan: Array<{ readonly paymentMethodId: TId; readonly amount: number }> = [];
  if (Math.abs(currentTotalDue) === refundedTotal) {
    for (const line of refundedPaymentLines) {
      plan.push({ paymentMethodId: line.paymentMethodId, amount: -line.amount });
    }
    return plan;
  }

  let remainingDue = currentTotalDue;
  for (const line of refundedPaymentLines) {
    if (line.paymentProvider !== 'razorpay') continue;
    if (remainingDue >= 0) break;
    const amount = -Math.min(Math.abs(remainingDue), line.amount);
    plan.push({ paymentMethodId: line.paymentMethodId, amount });
    remainingDue = remainingDue - amount; // adding negative payment increases remainingDue toward 0
  }

  if (remainingDue < 0) {
    for (const line of refundedPaymentLines) {
      if (remainingDue >= 0) break;
      if (line.paymentProvider === 'razorpay') continue;
      const amount = -Math.min(Math.abs(remainingDue), line.amount);
      plan.push({ paymentMethodId: line.paymentMethodId, amount });
      remainingDue = remainingDue - amount;
    }
  }

  return plan;
}
