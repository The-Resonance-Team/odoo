// Odoo 20 source: odoo-old/addons/pos_mollie/static/src/payment_mollie.js
// (send/cancel/refund status handling and polling)

/** Payment creation is accepted when Mollie returns open or pending. */
export function isMolliePaymentInitiated(status: string): boolean {
  return status === 'open' || status === 'pending';
}

/** Refund creation is accepted when Mollie returns queued or pending. */
export function isMollieRefundInitiated(status: string): boolean {
  return status === 'queued' || status === 'pending';
}

/** Terminal statuses treated as a finished non-successful payment. */
export function isMollieTerminalFailureStatus(status: string): boolean {
  return status === 'canceled' || status === 'failed' || status === 'expired';
}

export function isMolliePaidStatus(status: string): boolean {
  return status === 'paid';
}

export function isMollieFailedStatus(status: string): boolean {
  return status === 'failed';
}

export function isMollieExpiredStatus(status: string): boolean {
  return status === 'expired';
}

/**
 * When cancel_payment errors, Odoo checks the payment status and treats a
 * canceled/failed/expired status as a successful cancellation.
 */
export function shouldTreatMollieCancelAsSuccess(status: string): boolean {
  return isMollieTerminalFailureStatus(status);
}

/** Polling stops once the status is no longer open/pending. */
export function isMolliePaymentSettled(status: string): boolean {
  return !isMolliePaymentInitiated(status);
}
