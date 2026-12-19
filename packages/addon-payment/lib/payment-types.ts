// Shared value types for the payment port. They are plain string unions so
// callers can pass Odoo selection keys directly; no ORM record is involved.

/** `payment.transaction.state` selection keys (payment_transaction.py:80-92). */
export type TransactionState = 'draft' | 'pending' | 'authorized' | 'done' | 'cancel' | 'error';

/** `payment.transaction.operation` selection keys (payment_transaction.py:106-120). */
export type TransactionOperation =
  | 'online_redirect'
  | 'online_direct'
  | 'online_token'
  | 'validation'
  | 'offline'
  | 'refund';

/** Support level shared by manual capture and refunds. */
export type FeatureSupportLevel = 'none' | 'full_only' | 'partial';

/** A client-side warning dict, as returned by Odoo onchange methods. */
export interface UiWarning {
  readonly title: string;
  readonly message: string;
}
