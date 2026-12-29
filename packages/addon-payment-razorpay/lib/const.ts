// Razorpay constants: currencies, country codes, payment-method sets and
// mappings, mandate caps and payment-status groups.
// Source: odoo-old/addons/payment_razorpay/const.py (Odoo 20 @ 67611077d3ee).

export const OAUTH_URL = 'https://razorpay.api.odoo.com/api/razorpay/';

// The currencies supported by Razorpay, in ISO 4217 format (const.py:8-102).
// Last updated upstream on May 26, 2021.
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'AED',
  'ALL',
  'AMD',
  'ARS',
  'AUD',
  'AWG',
  'BBD',
  'BDT',
  'BMD',
  'BND',
  'BOB',
  'BSD',
  'BWP',
  'BZD',
  'CAD',
  'CHF',
  'CNY',
  'COP',
  'CRC',
  'CUP',
  'CZK',
  'DKK',
  'DOP',
  'DZD',
  'EGP',
  'ETB',
  'EUR',
  'FJD',
  'GBP',
  'GHS',
  'GIP',
  'GMD',
  'GTQ',
  'GYD',
  'HKD',
  'HNL',
  'HRK',
  'HTG',
  'HUF',
  'IDR',
  'ILS',
  'INR',
  'JMD',
  'KES',
  'KGS',
  'KHR',
  'KYD',
  'KZT',
  'LAK',
  'LKR',
  'LRD',
  'LSL',
  'MAD',
  'MDL',
  'MKD',
  'MMK',
  'MNT',
  'MOP',
  'MUR',
  'MVR',
  'MWK',
  'MXN',
  'MYR',
  'NAD',
  'NGN',
  'NIO',
  'NOK',
  'NPR',
  'NZD',
  'PEN',
  'PGK',
  'PHP',
  'PKR',
  'QAR',
  'RUB',
  'SAR',
  'SCR',
  'SEK',
  'SGD',
  'SLL',
  'SOS',
  'SSP',
  'SVC',
  'SZL',
  'THB',
  'TTD',
  'TZS',
  'USD',
  'UYU',
  'UZS',
  'YER',
  'ZAR',
];

// The codes of the countries where OAuth is enabled (const.py:104).
export const OAUTH_SUPPORTED_COUNTRY_CODES: readonly string[] = ['IN'];

// The codes of the default primary payment methods to activate (const.py:107).
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

// The codes of payment methods that are not recognized by the orders API
// (const.py:110).
export const FALLBACK_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([
  'emi_india',
  'fpx',
  'paylater_india',
  'wallets_india',
]);

// The codes of payment methods that require redirection back to the website
// (const.py:113).
export const REDIRECT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['fpx']);

// Mapping of payment method codes to Razorpay codes (const.py:116-120).
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  wallets_india: 'wallet',
  paylater_india: 'paylater',
  emi_india: 'emi',
};

// The maximum amount in INR that can be paid through an eMandate
// (const.py:123).
export const MANDATE_MAX_AMOUNT: Readonly<Record<string, number>> = {
  card: 1000000,
  upi: 100000,
};

// Mapping of transaction states to Razorpay's payment statuses
// (const.py:127-132). "refunded" is in "done" to discard refunded txs.
export const PAYMENT_STATUS_MAPPING = {
  pending: ['created', 'pending'],
  authorized: ['authorized'],
  done: ['captured', 'refunded', 'processed'],
  error: ['failed'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type PaymentStatusGroup = keyof typeof PAYMENT_STATUS_MAPPING;

// The group a Razorpay payment status belongs to, or null when unsupported.
export function paymentStatusGroup(status: string | null | undefined): PaymentStatusGroup | null {
  if (status == null) return null;
  for (const group of Object.keys(PAYMENT_STATUS_MAPPING) as PaymentStatusGroup[]) {
    if ((PAYMENT_STATUS_MAPPING[group] as readonly string[]).includes(status)) return group;
  }
  return null;
}

// Events that are handled by the webhook (const.py:135-141).
export const HANDLED_WEBHOOK_EVENTS: readonly string[] = [
  'payment.authorized',
  'payment.captured',
  'payment.failed',
  'refund.failed',
  'refund.processed',
];
