// Constants from odoo-old/addons/payment_buckaroo/const.py
// (pinned Odoo 20 commit 67611077d3ee). Storage-free values only.

/** The technical code of the Buckaroo provider (payment_provider.py:16). */
export const PROVIDER_CODE = 'buckaroo';

/** The label of the Buckaroo provider selection entry (payment_provider.py:16). */
export const PROVIDER_NAME = 'Buckaroo';

/** The codes of the default primary payment methods to activate (const.py:4). */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['card'];

/**
 * Mapping of generic payment method codes to Buckaroo codes (const.py:10-34).
 * Buckaroo's "Services.ServiceList.Name" in the Example request.
 */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  alipay: 'Alipay',
  apple_pay: 'applepay',
  bancontact: 'bancontactmrcash',
  belfius: 'belfius',
  billink: 'Billink',
  card: 'mastercard',
  cartes_bancaires: 'CarteBancaire',
  eps: 'eps',
  giropay: 'GiroPay',
  in3: 'Capayable',
  ideal: 'ideal',
  kbc: 'KBCPaymentButton',
  bank_reference: 'PayByBank',
  p24: 'Przelewy24',
  paypal: 'paypal',
  poste_pay: 'PostePay',
  sepa_direct_debit: 'SepaDirectDebit',
  tinka: 'Tinka',
  trustly: 'Trustly',
  wechat_pay: 'WeChatPay',
  klarna: 'klarna',
  afterpay_riverty: 'afterpay',
  wero: 'Wero',
};

/** The transaction state buckets Buckaroo status codes map to (const.py:39-45). */
export type BuckarooStatus = 'pending' | 'done' | 'cancel' | 'refused' | 'error';

/** Mapping of transaction states to Buckaroo status codes (const.py:39-45). */
export const STATUS_CODES_MAPPING: Readonly<Record<BuckarooStatus, readonly number[]>> = {
  pending: [790, 791, 792, 793],
  done: [190],
  cancel: [890, 891],
  refused: [690],
  error: [490, 491, 492],
};

/** The currencies supported by Buckaroo, ISO 4217 (const.py:50). */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'EUR',
  'GBP',
  'PLN',
  'DKK',
  'NOK',
  'SEK',
  'CHF',
  'USD',
];

/** Live checkout API URL (payment_provider.py:63). */
export const LIVE_API_URL = 'https://checkout.buckaroo.nl/html/';

/** Test checkout API URL (payment_provider.py:64). */
export const TEST_API_URL = 'https://testcheckout.buckaroo.nl/html/';

/** Return-from-checkout route (controllers/main.py:15). */
export const RETURN_URL = '/payment/buckaroo/return';

/** Webhook notification route (controllers/main.py:16). */
export const WEBHOOK_URL = '/payment/buckaroo/webhook';
