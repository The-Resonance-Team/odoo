// Odoo 20 source: odoo-old/addons/pos_mollie/static/src/payment_mollie.js
// (_findOriginalPaymentId, _extractErrorMessage)

import { MOLLIE_PROVIDER_CODE } from './constants';

export type MolliePaymentCandidate = {
  provider: string;
  amount: number;
  transactionId: string | null | undefined;
};

export type MollieRefundMatchInput = {
  /** Payments of the refunded (original) order; null when no refunded order. */
  refundedOrderPayments: readonly MolliePaymentCandidate[] | null;
  /** Remaining due of the current refund order (signed). */
  remainingDue: number;
};

/**
 * Find the original Mollie transaction to refund.
 *
 * Odoo picks the first payment on the refunded order whose provider is
 * "mollie" and whose amount is <= abs(remainingDue). Returns null when there
 * is no refunded order or no matching payment.
 */
export function findMollieOriginalPaymentId(input: MollieRefundMatchInput): string | null {
  if (!input.refundedOrderPayments) {
    return null;
  }
  const amountDue = Math.abs(input.remainingDue);
  const matched = input.refundedOrderPayments.find(
    (line) => line.provider === MOLLIE_PROVIDER_CODE && line.amount <= amountDue,
  );
  return matched?.transactionId ?? null;
}

export type MollieLikeError =
  | string
  | {
      name?: string;
      data?: { message?: string };
      message?: string;
    };

/**
 * Extract a human-readable message from a Mollie/payment RPC error, matching
 * the POS frontend behavior.
 */
export function extractMollieErrorMessage(error: MollieLikeError): string {
  if (typeof error === 'string') {
    return error;
  }
  if (error.name === 'RPC_ERROR') {
    return error.data?.message ?? '';
  }
  return error.message ?? '';
}

export type MollieStatusNotification = {
  status: string;
  card_no?: string;
  card_type?: string;
  card_brand?: string;
  status_reason?: { message?: string } | null;
};

export type MollieStatusOutcome = {
  successful: boolean;
  cardNo?: string;
  cardType?: string;
  cardBrand?: string;
  errorKind?: 'failed' | 'expired';
  errorMessage?: string;
};

/**
 * Interpret a Mollie status notification/poll result.
 *
 * "paid" is successful and carries card details. "failed" and "expired" are
 * unsuccessful; "failed" carries the status reason message when present.
 * Other statuses are unsuccessful with no specific error kind (caller decides).
 */
export function interpretMolliePaymentStatus(
  notification: MollieStatusNotification,
): MollieStatusOutcome {
  const successful = notification.status === 'paid';
  const outcome: MollieStatusOutcome = { successful };

  if (successful) {
    outcome.cardNo = notification.card_no;
    outcome.cardType = notification.card_type;
    outcome.cardBrand = notification.card_brand;
  }

  if (notification.status === 'failed') {
    outcome.errorKind = 'failed';
    outcome.errorMessage = notification.status_reason?.message;
  }
  if (notification.status === 'expired') {
    outcome.errorKind = 'expired';
  }

  return outcome;
}
