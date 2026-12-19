// Model field defaults of the payment addon, as declared in Odoo 20.
// Source: addons/payment/models/payment_provider.py:31-206,
// payment_method.py:16-48, payment_token.py:14-45,
// payment_transaction.py:34-110, and res_company.py:9-29.

/** `payment.provider` field defaults (payment_provider.py:31-52,184-203). */
export const PAYMENT_PROVIDER_DEFAULTS = {
  code: 'none',
  active: true,
  sequence: 1000,
} as const;

/** `payment.method` field defaults (payment_method.py:16-48). */
export const PAYMENT_METHOD_DEFAULTS = {
  sequence: 1000,
  supportManualCapture: 'none',
  supportRefund: 'none',
  active: false,
} as const;

/** `payment.token` field defaults (payment_token.py:14-45). */
export const PAYMENT_TOKEN_DEFAULTS = {
  active: true,
} as const;

/** `payment.transaction` field defaults (payment_transaction.py:34-110). */
export const PAYMENT_TRANSACTION_DEFAULTS = {
  state: 'draft',
} as const;

/** `res.company` payment label defaults (res_company.py:19-29). */
export const PAY_NOW_LABEL = 'Pay now';
export const PAY_LATER_LABEL = 'Confirm';
