// `payment.transaction` action helpers.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:314-471
// (action methods and the feedback notification).

import type { FeatureSupportLevel, TransactionState } from './payment-types';

/** `action_capture` (payment_transaction.py:373-400): open the wizard when a provider supports partial capture. */
export function shouldOpenCaptureWizard(
  supportManualCaptures: readonly FeatureSupportLevel[],
): boolean {
  return supportManualCaptures.some((support) => support === 'partial');
}

/** `action_void` (payment_transaction.py:402-424): only authorized transactions can be voided. */
export function checkVoidable(states: readonly TransactionState[]): string | null {
  return states.some((state) => state !== 'authorized')
    ? 'Only authorized transactions can be voided.'
    : null;
}

/** `action_refund` (payment_transaction.py:426-445): only confirmed transactions can be refunded. */
export function checkRefundable(states: readonly TransactionState[]): string | null {
  return states.some((state) => state !== 'done')
    ? 'Only confirmed transactions can be refunded.'
    : null;
}

export interface ActionNotification {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success' | 'danger';
    readonly message: string;
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
}

/**
 * `_build_action_feedback_notification`
 * (payment_transaction.py:447-471): a success notification, or a danger one
 * listing the failed transaction references.
 */
export function buildActionFeedbackNotification(
  failedReferences: readonly string[],
): ActionNotification {
  const hasFailures = failedReferences.length > 0;
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: hasFailures ? 'danger' : 'success',
      message: hasFailures
        ? `Your payment operation could not be completed for following transactions: ${failedReferences.join(', ')}`
        : 'Your payment operation has been successfully submitted.',
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}

/**
 * `action_view_refunds` (payment_transaction.py:314-338): a single refund
 * opens its form; several open the list filtered on the source transaction.
 * The caller resolves the refund ids in Odoo order (`id desc`).
 */
export function buildRefundAction(
  refundsCount: number,
  refundTransactionIds: readonly number[],
  sourceTransactionId: number,
): Record<string, unknown> {
  const action: Record<string, unknown> = {
    name: 'Refund',
    res_model: 'payment.transaction',
    type: 'ir.actions.act_window',
  };
  if (refundsCount === 1) {
    action.res_id = refundTransactionIds[0];
    action.view_mode = 'form';
  } else {
    action.view_mode = 'list,form';
    action.domain = [['source_transaction_id', '=', sourceTransactionId]];
  }
  return action;
}

/** `action_view_payment_data` (payment_transaction.py:340-356). */
export function buildPaymentDataAction(
  paymentDataCount: number,
  paymentDataIds: readonly number[],
  transactionId: number,
): Record<string, unknown> {
  const action: Record<string, unknown> = {
    name: 'Pending Updates',
    type: 'ir.actions.act_window',
    domain: [['transaction_id', '=', transactionId]],
    res_model: 'payment.data',
    view_mode: 'list,form',
  };
  if (paymentDataCount === 1) {
    action.view_mode = 'form';
    action.res_id = paymentDataIds[0];
  }
  return action;
}

/** `action_view_child_transactions` (payment_transaction.py:358-371). */
export function buildChildTransactionsAction(transactionId: number): Record<string, unknown> {
  return {
    name: 'Operations',
    type: 'ir.actions.act_window',
    res_model: 'payment.transaction',
    view_mode: 'list,form',
    domain: [['source_transaction_id', '=', transactionId]],
  };
}
