// Constants ported from payment_payu/const.py (Odoo 20, pinned 67611077d3ee).
// Odoo's frozendict/tuple containers become readonly objects and tuples;
// recordsets and translations stay with the caller.

/** Technical code of the PayU provider (payment_provider.py:17). */
export const PAYU_PROVIDER_CODE = 'payu';

/** OAUTH_URL (const.py:5): base of the PayU OAuth proxy. */
export const PAYU_OAUTH_URL = 'https://payu.api.odoo.com/api/payu/1';

/** OAUTH_RETURN_ROUTE (const.py:6). */
export const PAYU_OAUTH_RETURN_ROUTE = '/payment/payu/oauth/return';

/** PARTNER_API_URL (const.py:7): base for OAuth-authenticated partner calls. */
export const PAYU_PARTNER_API_URL = 'https://partner.payu.in';

/** PAYMENT_API_LIVE_URL (const.py:8). */
export const PAYU_PAYMENT_API_LIVE_URL = 'https://secure.payu.in';

/** PAYMENT_API_TEST_URL (const.py:9). */
export const PAYU_PAYMENT_API_TEST_URL = 'https://test.payu.in';

/** PAYMENT_RETURN_ROUTE (const.py:10). */
export const PAYU_PAYMENT_RETURN_ROUTE = '/payment/payu/return';

/** WEBHOOK_ROUTE (const.py:11). */
export const PAYU_WEBHOOK_ROUTE = '/payment/payu/webhook';

/**
 * SUPPORTED_CURRENCIES (const.py:17): PayU accounts are configured for a
 * single settlement/display currency, so only INR is supported.
 */
export const PAYU_SUPPORTED_CURRENCIES = ['INR'] as const;

/** DEFAULT_PAYMENT_METHOD_CODES (const.py:20). */
export const PAYU_DEFAULT_PAYMENT_METHOD_CODES = ['card', 'netbanking', 'upi'] as const;

/** PAYMENT_METHODS_MAPPING (const.py:23-31): generic code -> PayU paymethod. */
export const PAYU_PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  card: 'creditcard | debitcard',
  emi_india: 'emi',
  netbanking: 'netbanking',
  paylater_india: 'bnpl',
  upi: 'upi',
  wallets_india: 'cashcard',
};

/** PAYMENT_METHODS_RESPONSE_MAPPING (const.py:33-39): generic -> response code. */
export const PAYU_PAYMENT_METHODS_RESPONSE_MAPPING: Readonly<Record<string, string>> = {
  emi_india: 'EMI',
  netbanking: 'NB',
  paylater_india: 'BNPL',
  upi: 'UPI',
  wallets_india: 'CASH',
};

/**
 * SIGNATURE_KEYS (const.py:42-83): the fields hashed for a signature, in
 * order. `incoming` is PayU -> Odoo, `outgoing` Odoo -> PayU; the merchant
 * salt is injected into the data before joining.
 */
export const PAYU_SIGNATURE_KEYS = {
  outgoing: [
    'key',
    'txnid',
    'amount',
    'productinfo',
    'firstname',
    'email',
    'udf1',
    'udf2',
    'udf3',
    'udf4',
    'udf5',
    'udf6',
    'udf7',
    'udf8',
    'udf9',
    'udf10',
    'salt',
  ],
  incoming: [
    'salt',
    'status',
    'udf10',
    'udf9',
    'udf8',
    'udf7',
    'udf6',
    'udf5',
    'udf4',
    'udf3',
    'udf2',
    'udf1',
    'email',
    'firstname',
    'productinfo',
    'amount',
    'txnid',
    'key',
  ],
} as const;

export type PayuSignatureDirection = keyof typeof PAYU_SIGNATURE_KEYS;

/** PAYMENT_STATUS_MAPPING (const.py:85-89): Odoo state -> PayU statuses. */
export const PAYU_PAYMENT_STATUS_MAPPING = {
  pending: ['pending'],
  done: ['success'],
  error: ['failure'],
} as const;

export type PayuPaymentState = keyof typeof PAYU_PAYMENT_STATUS_MAPPING;

/** The credential fields added to payment.provider (payment_provider.py:18-21). */
export const PAYU_CREDENTIAL_FIELDS = ['payu_key_id', 'payu_merchant_salt'] as const;

export type PayuCredentialField = (typeof PAYU_CREDENTIAL_FIELDS)[number];
