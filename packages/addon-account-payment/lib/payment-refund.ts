// Pure ports of the account_payment refund computes of Odoo 20.
// Source: odoo-old/addons/account_payment/
//   models/account_payment.py
//     _compute_amount_available_for_refund   :50-71
//     _compute_refunds_count                 :94-105
//     _get_payment_refund_wizard_values     :216-223
//   wizards/payment_refund_wizard.py
//     _check_amount_to_refund_within_boundaries :38-45
//     _compute_refunded_amount                 :47-50
//     _compute_amount_to_refund               :52-55
//     _compute_support_refund                 :58-70
//     _compute_has_pending_refund             :72-80
//
// The functions decide values; searches, reconciliation and the refund action
// are the caller's or out of scope.

export type SupportRefund = 'none' | 'full_only' | 'partial';

// ---------------------------------------------------------------------------
// _compute_amount_available_for_refund (account_payment.py:50-71)
// ---------------------------------------------------------------------------

export interface RefundAmountAvailableInput {
  /** The payment has a linked transaction. */
  readonly hasTransaction: boolean;
  readonly providerSupportRefund: SupportRefund;
  /** support_refund of the transaction method's primary method, else the method. */
  readonly paymentMethodSupportRefund: SupportRefund;
  /** `tx.operation`. */
  readonly transactionOperation: string;
  readonly paymentAmount: number;
  /** Amounts of the payments linked to confirmed (done) refund transactions. */
  readonly refundPaymentAmounts: readonly number[];
}

/**
 * _compute_amount_available_for_refund (account_payment.py:50-71): only a
 * payment created by a transaction whose provider and payment method support
 * refunds, and which is not itself a refund, has an available amount: its
 * amount minus the absolute sum of the refund payments. Everything else is 0.
 * Pending refund transactions create no payment, so they do not reduce it.
 */
export function computeAmountAvailableForRefund(input: RefundAmountAvailableInput): number {
  if (
    !input.hasTransaction ||
    input.providerSupportRefund === 'none' ||
    input.paymentMethodSupportRefund === 'none' ||
    input.transactionOperation === 'refund'
  ) {
    return 0;
  }
  const refundedAmount = Math.abs(
    input.refundPaymentAmounts.reduce((total, amount) => total + amount, 0),
  );
  return input.paymentAmount - refundedAmount;
}

// ---------------------------------------------------------------------------
// _compute_refunds_count (account_payment.py:94-105)
// ---------------------------------------------------------------------------

export interface RefundTransactionRef {
  /** `tx.source_transaction_id.payment_id.id` of the source payment. */
  readonly sourcePaymentId: bigint | null;
  readonly operation: string;
}

/**
 * _compute_refunds_count (account_payment.py:94-105): per source payment, the
 * number of linked transactions whose operation is 'refund'; other operations
 * (redirect, direct, token, validation) are not refunds.
 */
export function computeRefundsCount(
  transactions: readonly RefundTransactionRef[],
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>();
  for (const transaction of transactions) {
    if (transaction.sourcePaymentId != null && transaction.operation === 'refund') {
      counts.set(transaction.sourcePaymentId, (counts.get(transaction.sourcePaymentId) ?? 0) + 1);
    }
  }
  return counts;
}

// ---------------------------------------------------------------------------
// _get_payment_refund_wizard_values (account_payment.py:216-223)
// ---------------------------------------------------------------------------

export interface RefundWizardValues {
  readonly transactionId: bigint | null;
  readonly paymentAmount: number;
  readonly amountAvailableForRefund: number;
}

/** _get_payment_refund_wizard_values (account_payment.py:216-223). */
export function computeRefundWizardValues(
  transactionId: bigint | null,
  paymentAmount: number,
  amountAvailableForRefund: number,
): RefundWizardValues {
  return { transactionId, paymentAmount, amountAvailableForRefund };
}

// ---------------------------------------------------------------------------
// payment_refund_wizard.py computes and check (:38-80)
// ---------------------------------------------------------------------------

export interface RefundAmountCheck {
  readonly ok: boolean;
  /** The maximum refund, present when the check fails. */
  readonly max?: number;
}

/**
 * _check_amount_to_refund_within_boundaries (payment_refund_wizard.py:38-45):
 * the amount must be strictly positive and at most the available amount.
 * Odoo raises ValidationError "The amount to be refunded must be positive and
 * cannot be superior to %s." with the available amount; the caller renders it.
 */
export function checkRefundAmount(
  amountToRefund: number,
  amountAvailableForRefund: number,
): RefundAmountCheck {
  if (!(amountToRefund > 0 && amountToRefund <= amountAvailableForRefund)) {
    return { ok: false, max: amountAvailableForRefund };
  }
  return { ok: true };
}

/** _compute_refunded_amount (payment_refund_wizard.py:47-50). */
export function computeRefundedAmount(
  paymentAmount: number,
  amountAvailableForRefund: number,
): number {
  return paymentAmount - amountAvailableForRefund;
}

/**
 * _compute_amount_to_refund (payment_refund_wizard.py:52-55): the default
 * refund amount is the whole available amount.
 */
export function computeDefaultAmountToRefund(amountAvailableForRefund: number): number {
  return amountAvailableForRefund;
}

export interface PaymentMethodRefundSupport {
  readonly supportRefund: SupportRefund;
}

/**
 * _compute_support_refund (payment_refund_wizard.py:58-70): the primary
 * payment method's support replaces the method's; 'none' wins, then
 * 'full_only', else both support partial refunds.
 */
export function computeSupportRefund(
  providerSupportRefund: SupportRefund,
  primaryPaymentMethod: PaymentMethodRefundSupport | null,
  paymentMethod: PaymentMethodRefundSupport,
): SupportRefund {
  const methodSupportRefund = (primaryPaymentMethod ?? paymentMethod).supportRefund;
  if (providerSupportRefund === 'none' || methodSupportRefund === 'none') {
    return 'none';
  }
  if (providerSupportRefund === 'full_only' || methodSupportRefund === 'full_only') {
    return 'full_only';
  }
  return 'partial';
}

/** _compute_has_pending_refund (payment_refund_wizard.py:72-80). */
export function computeHasPendingRefund(pendingRefundsCount: number): boolean {
  return pendingRefundsCount > 0;
}
