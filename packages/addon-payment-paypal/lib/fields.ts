// Field lists, the selection entry and defaults the addon declares
// (Odoo 20 @ 67611077d3ee). They are data for the caller's ORM layer; the
// fields themselves and their storage stay out of scope.

/** The `code` selection entry added by the addon (payment_provider.py:22-24). */
export const PAYPAL_PROVIDER_CODE = 'paypal';
export const PAYPAL_PROVIDER_SELECTION_LABEL = 'PayPal';

/** `payment.provider` fields added by the addon (payment_provider.py:26-55). */
export const PAYPAL_PROVIDER_FIELDS: readonly string[] = [
  'paypal_email_account',
  'paypal_account_id',
  'paypal_client_id',
  'paypal_client_secret',
  'paypal_webhook_id',
  'paypal_seller_nonce',
  'paypal_is_oauth_onboarded',
  'paypal_payments_receivable',
  'paypal_email_confirmed',
  'paypal_access_token',
  'paypal_access_token_expiry',
];

/** `payment.transaction` fields added by the addon (payment_transaction.py:20-25). */
export const PAYPAL_TRANSACTION_FIELDS: readonly string[] = [
  'paypal_setup_token_ref',
  'paypal_type',
];

/** `paypal_access_token_expiry` default (payment_provider.py:44-49). */
export const PAYPAL_ACCESS_TOKEN_EXPIRY_DEFAULT = '1970-01-01';
