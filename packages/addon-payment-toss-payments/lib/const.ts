// Odoo constants of payment_toss_payments.
// Source: odoo-old/addons/payment_toss_payments/const.py (pinned 67611077d3ee)
//   SENSITIVE_KEYS                               :5-6
//   PAYMENT_SUCCESS_RETURN_ROUTE                  :8
//   PAYMENT_FAILURE_RETURN_ROUTE                  :9
//   WEBHOOK_ROUTE                                :10
//   SUPPORTED_CURRENCY                           :13
//   DEFAULT_PAYMENT_METHOD_CODES                  :16
//   PAYMENT_METHODS_MAPPING                       :19
//   PAYMENT_STATUS_MAPPING                       :22
//   VERIFICATION_EXEMPT_STATUSES                  :26
//   HANDLED_WEBHOOK_EVENTS                        :29
// Odoo declares two sets and two dicts; the sets become ReadonlySet and the
// dicts readonly records, in source order.

/** The provider code of this addon (payment_provider.py:19, payment_transaction.py:37, ...). */
export const PROVIDER_CODE = 'toss_payments';

export const PAYMENT_SUCCESS_RETURN_ROUTE = '/payment/toss-payments/success';
export const PAYMENT_FAILURE_RETURN_ROUTE = '/payment/toss-payments/failure';
export const WEBHOOK_ROUTE = '/payment/toss-payments/webhook';

/** The only currency supported by Toss Payments, in ISO 4217 format. */
export const SUPPORTED_CURRENCY = 'KRW';

/** The codes of the default primary payment methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** Mapping of payment method codes to Toss Payments codes. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  card: 'CARD',
  bank_transfer: 'TRANSFER',
  mobile: 'MOBILE_PHONE',
};

/** Mapping of transaction states to Toss Payments' payment statuses. */
export const PAYMENT_STATUS_MAPPING: Readonly<Record<'done' | 'canceled' | 'error', string>> = {
  done: 'DONE',
  canceled: 'EXPIRED',
  error: 'ABORTED',
};

/**
 * Event statuses to skip secret key verification.
 * Odoo marks this constant as no longer used; kept until master drops it.
 */
export const VERIFICATION_EXEMPT_STATUSES: ReadonlySet<string> = new Set(['EXPIRED', 'ABORTED']);

/** Events that are handled by the webhook. */
export const HANDLED_WEBHOOK_EVENTS: ReadonlySet<string> = new Set(['PAYMENT_STATUS_CHANGED']);

/** Keys of the values that must be redacted from payment logs. */
export const SENSITIVE_KEYS: ReadonlySet<string> = new Set(['secret']);
