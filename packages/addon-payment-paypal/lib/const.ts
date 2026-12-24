// Pure data from payment_paypal/const.py (Odoo 20 @ 67611077d3ee).
// Routes, supported currencies, transaction-state mappings, webhook events and
// the OAuth identifiers Odoo uses as a PayPal partner.

/** PayPal-specific keys added to the global payment sensitive-key set. */
export const SENSITIVE_KEYS: ReadonlySet<string> = new Set(['client_secret']);

export const PAYMENT_COMPLETE_ORDER_ROUTE = '/payment/paypal/complete_order';
export const PAYMENT_RETURN_ROUTE = '/payment/paypal/return';
export const PAYMENT_CANCEL_ROUTE = '/payment/paypal/cancel';
export const WEBHOOK_ROUTE = '/payment/paypal/webhook/';
export const OAUTH_INIT_ROUTE = '/payment/paypal/oauth/init';
export const OAUTH_FINALIZE_ROUTE = '/payment/paypal/oauth/finalize';

/**
 * ISO 4217 codes of currencies supported by PayPal, in Odoo's order.
 * CNY is absent: it requires in-country PayPal accounts.
 */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'AUD',
  'BRL',
  'CAD',
  'CZK',
  'DKK',
  'EUR',
  'HKD',
  'HUF',
  'ILS',
  'JPY',
  'MYR',
  'MXN',
  'TWD',
  'NZD',
  'NOK',
  'PHP',
  'PLN',
  'GBP',
  'RUB',
  'SGD',
  'SEK',
  'CHF',
  'THB',
  'USD',
];

/** The codes of the default primary payment methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['paypal', 'card']);

/**
 * Mapping of transaction states to PayPal payment statuses.
 * See https://developer.paypal.com/docs/api/orders/v2/#definition-capture_status
 * and https://developer.paypal.com/api/rest/webhooks/event-names/#orders.
 */
export const PAYMENT_STATUS_MAPPING = {
  pending: ['PENDING', 'CREATED', 'APPROVED', 'PAYER_ACTION_REQUIRED'],
  done: ['COMPLETED', 'CAPTURED'],
  cancel: ['CANCELED', 'VOIDED'],
  error: ['FAILED', 'DECLINED'],
} as const;

export type PaypalPaymentStatusCategory = keyof typeof PAYMENT_STATUS_MAPPING;

/** Events handled by the webhook. */
export const CHECKOUT_WEBHOOK_EVENTS: readonly string[] = [
  'CHECKOUT.ORDER.COMPLETED',
  'CHECKOUT.ORDER.APPROVED',
  'CHECKOUT.ORDER.DECLINED',
  'CHECKOUT.PAYMENT-APPROVAL.REVERSED',
];
export const CAPTURE_WEBHOOK_EVENTS: readonly string[] = [
  'PAYMENT.CAPTURE.COMPLETED',
  'PAYMENT.CAPTURE.DENIED',
];
export const VAULT_WEBHOOK_EVENTS: readonly string[] = ['VAULT.PAYMENT-TOKEN.CREATED'];
export const MERCHANT_WEBHOOK_EVENTS: readonly string[] = [
  'CUSTOMER.MERCHANT-INTEGRATION.SELLER-EMAIL-CONFIRMED',
];

/** The merchant capability required to vault PayPal wallets. */
export const VAULTING_CAPABILITY = 'PAYPAL_WALLET_VAULTING_ADVANCED';

/** Odoo's public identifiers as a PayPal Partner for OAuth. */
export const OAUTH_ODOO_PARTNER_ID = 'NYQZQ556CZFVG';
export const OAUTH_ODOO_CLIENT_ID =
  'BAA9Z9LIfuRq0p1YAscasv-yxisCONm-ZtVQsuB-decHlQxzt1zciHYn4qYVjBdWEuuGzB52HBEUYEWrDg';
export const OAUTH_ODOO_TEST_PARTNER_ID = 'QHZVTLZNWGSEW';
export const OAUTH_ODOO_TEST_CLIENT_ID =
  'AUssUsouGEwQ-elJwte7-ullwiRUY3eQyYlWU-1T6iI7-zVw7bveLzjm8ue53fhVFBojRE6RNQZiecp';

/** The attribution id PayPal uses to recognize Odoo transactions. */
export const PAYPAL_PARTNER_ATTRIBUTION_ID = 'ODOO_SP_DIRECT';
