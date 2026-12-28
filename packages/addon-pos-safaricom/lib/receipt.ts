import type { ReceiptPayment } from './types';

/**
 * Odoo: `pos.order.receipt._order_receipt_generate_payment_data`.
 * Adds `safaricom_transaction_id` (or empty string) to each payment line.
 */
export function addSafaricomTransactionIds<
  T extends ReceiptPayment,
  P extends { readonly id: number | string; readonly safaricom_transaction_id?: string | null },
>(
  payments: readonly T[],
  paymentRecords: readonly P[],
): Array<T & { safaricom_transaction_id: string }> {
  const byId = new Map(paymentRecords.map((p) => [p.id, p.safaricom_transaction_id ?? '']));
  return payments.map((payment) => ({
    ...payment,
    safaricom_transaction_id: byId.get(payment.id) ?? '',
  }));
}
