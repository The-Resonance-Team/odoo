// Stripe provider constants.
// Source: Odoo 20 addons/payment_stripe/const.py:5-145.

/** The Stripe API version implemented by the module. const.py:11. */
export const API_VERSION = '2019-05-16';

/** The Stripe proxy URL used by Stripe Connect requests. const.py:14. */
export const PROXY_URL = 'https://stripe.api.odoo.com/api/stripe/';

/** The primary payment method codes activated by default. const.py:17. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** Mapping of Odoo payment method codes to Stripe codes. const.py:20-30. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  acss_direct_debit: 'acss_debit',
  ach_direct_debit: 'us_bank_account',
  bacs_direct_debit: 'bacs_debit',
  becs_direct_debit: 'au_becs_debit',
  sepa_direct_debit: 'sepa_debit',
  afterpay: 'afterpay_clearpay',
  clearpay: 'afterpay_clearpay',
  cash_app_pay: 'cashapp',
  mobile_pay: 'mobilepay',
};

/** Currencies for which Indian eMandates can be created. const.py:32-45. */
export const INDIAN_MANDATES_SUPPORTED_CURRENCIES: ReadonlySet<string> = new Set([
  'USD',
  'EUR',
  'GBP',
  'SGD',
  'CAD',
  'CHF',
  'SEK',
  'AED',
  'JPY',
  'NOK',
  'MYR',
  'HKD',
]);

/** The transaction state groups a Stripe object status can map to. const.py:52-60. */
export type StripeStatusGroup = 'draft' | 'pending' | 'authorized' | 'done' | 'cancel' | 'error';

/**
 * Mapping of transaction state groups to {Payment,Setup}Intent and Refund statuses.
 * const.py:52-60.
 */
export const STATUS_MAPPING: Readonly<Record<StripeStatusGroup, readonly string[]>> = {
  draft: ['requires_confirmation', 'requires_action'],
  pending: ['processing', 'pending'],
  authorized: ['requires_capture'],
  done: ['succeeded'],
  cancel: ['canceled'],
  error: ['requires_payment_method', 'failed'],
};

/** The webhook events handled by the controller. const.py:62-71. */
export const HANDLED_WEBHOOK_EVENTS: readonly string[] = [
  'payment_intent.processing',
  'payment_intent.amount_capturable_updated',
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'payment_intent.canceled',
  'setup_intent.succeeded',
  'charge.refunded',
  'charge.refund.updated',
];

/** The countries supported by Stripe. const.py:74-123. */
export const SUPPORTED_COUNTRIES: ReadonlySet<string> = new Set([
  'AE',
  'AT',
  'AU',
  'BE',
  'BG',
  'BR',
  'CA',
  'CH',
  'CY',
  'CZ',
  'DE',
  'DK',
  'EE',
  'ES',
  'FI',
  'FR',
  'GB',
  'GI',
  'GR',
  'HK',
  'HR',
  'HU',
  'ID',
  'IE',
  'IT',
  'JP',
  'LI',
  'LT',
  'LU',
  'LV',
  'MT',
  'MX',
  'MY',
  'NL',
  'NO',
  'NZ',
  'PH',
  'PL',
  'PT',
  'RO',
  'SE',
  'SG',
  'SI',
  'SK',
  'TH',
  'US',
]);

/**
 * Outlying territories mapped to the parent territory Stripe account country.
 * const.py:126-134.
 */
export const COUNTRY_MAPPING: Readonly<Record<string, string>> = {
  MQ: 'FR',
  GP: 'FR',
  GF: 'FR',
  RE: 'FR',
  YT: 'FR',
  MF: 'FR',
};

/**
 * Stripe-specific currency decimals, only for currencies where Stripe does not follow
 * ISO 4217. const.py:137-145.
 */
export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  ISK: 2,
  UGX: 2,
  MGA: 0,
};

/** Values Stripe must redact from logs. const.py:5-9. */
export const SENSITIVE_KEYS: ReadonlySet<string> = new Set(['client_secret', 'secret']);
