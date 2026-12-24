// Pure port of Odoo 20 pos_online_payment/models/payment_transaction.py.
// The transaction recordset, `_create_payment`, `add_payment`, the bus and the
// order processing stay with the caller.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/**
 * `_compute_reference_prefix` (`payment_transaction.py:13-25`): the POS order
 * reference when the values carry a POS order, null when the caller should
 * use the base prefix.
 */
export function computeReferencePrefix(posOrderReference?: string | null): string | null {
  return posOrderReference ?? null;
}

export interface PosOnlinePaymentProcessInput {
  state: string;
  posOrderId?: number | null;
  /** `tx.payment_id.pos_order_id`, already read. */
  paymentPosOrderId?: number | null;
}

/**
 * The guard of `_process_pos_online_payment` (`payment_transaction.py:32-70`):
 * an authorized or done transaction linked to a POS order whose accounting
 * payment is not yet linked to another order.
 */
export function shouldProcessPosOnlinePayment(input: PosOnlinePaymentProcessInput): boolean {
  return (
    (input.state === 'authorized' || input.state === 'done') &&
    Boolean(input.posOrderId) &&
    !input.paymentPosOrderId
  );
}

/** `float_compare(tx.amount, 0.0, precision_rounding=...)` <= 0 (`:37-38`). */
export function isNonPositiveOnlinePaymentAmount(amount: number, rounding: number): boolean {
  return compareCurrencyAmounts(amount, 0, rounding) <= 0;
}

export function negativeOnlinePaymentAmountMessage(transactionId: number): string {
  return `The payment transaction (${transactionId}) has a negative amount.`;
}

export function missingOnlinePaymentMessage(transactionId: number): string {
  return `The POS online payment (tx.id=${transactionId}) could not be saved correctly`;
}

export function missingOnlinePaymentMethodMessage(transactionId: number): string {
  return `The POS online payment (tx.id=${transactionId}) could not be saved correctly because the online payment method could not be found`;
}

export interface PosOnlinePaymentValuesInput {
  amount: number;
  paymentDate: string;
  paymentMethodId: number;
  onlineAccountPaymentId: number;
  posOrderId: number;
}

/** The `add_payment` values of `_process_pos_online_payment` (`:57-63`). */
export function buildPosOnlinePaymentValues(input: PosOnlinePaymentValuesInput): {
  amount: number;
  payment_date: string;
  payment_method_id: number;
  online_account_payment_id: number;
  pos_order_id: number;
} {
  return {
    amount: input.amount,
    payment_date: input.paymentDate,
    payment_method_id: input.paymentMethodId,
    online_account_payment_id: input.onlineAccountPaymentId,
    pos_order_id: input.posOrderId,
  };
}

/** The `tx.payment_id.update` values of `_process_pos_online_payment` (`:64-68`). */
export function buildTransactionPaymentUpdateValues(input: {
  paymentMethodId: number;
  posOrderId: number;
  posSessionId: number;
}): {
  pos_payment_method_id: number;
  pos_order_id: number;
  pos_session_id: number;
} {
  return {
    pos_payment_method_id: input.paymentMethodId,
    pos_order_id: input.posOrderId,
    pos_session_id: input.posSessionId,
  };
}

/** `pos_order.state == 'draft' and pos_order._is_pos_order_paid()` (`:69-70`). */
export function shouldProcessSavedOrder(orderState: string, isPosOrderPaid: boolean): boolean {
  return orderState === 'draft' && isPosOrderPaid;
}

/** The bus notification (`:71-76`): only the order id, the browser then RPCs. */
export function onlinePaymentsNotification(posOrderId: number): {
  channel: 'ONLINE_PAYMENTS_NOTIFICATION';
  message: { id: number };
} {
  return { channel: 'ONLINE_PAYMENTS_NOTIFICATION', message: { id: posOrderId } };
}
