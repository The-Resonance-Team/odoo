// Port of payment_mollie/const.py plus the controller route constants and
// the API root. Odoo references are to the pinned 20.0 checkout at
// 67611077d3ee. Lists keep Odoo's order; membership decisions live in
// lib/provider.ts and lib/payload.ts.

/** payment.provider code added by the addon (models/payment_provider.py:15-17). */
export const PROVIDER_CODE = 'mollie';

/** The API root every endpoint is joined with (models/payment_provider.py:58). */
export const MOLLIE_API_BASE_URL = 'https://api.mollie.com/v2/';

/** MollieController._return_url (controllers/main.py:17). */
export const RETURN_URL = '/payment/mollie/return';

/** MollieController._webhook_url (controllers/main.py:18). */
export const WEBHOOK_URL = '/payment/mollie/webhook';

/** ISO 15897 locales accepted by the payments API (const.py:5-27). */
export const SUPPORTED_LOCALES: readonly string[] = [
  'en_US',
  'nl_NL',
  'nl_BE',
  'fr_FR',
  'fr_BE',
  'de_DE',
  'de_AT',
  'de_CH',
  'es_ES',
  'ca_ES',
  'pt_PT',
  'it_IT',
  'nb_NO',
  'sv_SE',
  'fi_FI',
  'da_DK',
  'is_IS',
  'hu_HU',
  'pl_PL',
  'lv_LV',
  'lt_LT',
];

/**
 * ISO 4217 currency codes supported by Mollie; support varies per payment
 * method (const.py:31-62).
 */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'AED',
  'AUD',
  'BGN',
  'BRL',
  'CAD',
  'CHF',
  'CZK',
  'DKK',
  'EUR',
  'GBP',
  'HKD',
  'HRK',
  'HUF',
  'ILS',
  'ISK',
  'JPY',
  'MXN',
  'MYR',
  'NOK',
  'NZD',
  'PHP',
  'PLN',
  'RON',
  'RUB',
  'SEK',
  'SGD',
  'THB',
  'TWD',
  'USD',
  'ZAR',
];

/**
 * Primary payment method codes activated by default (const.py:65). Odoo
 * returns a Python set; the port keeps the one code as an array.
 */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['card'];

/**
 * Odoo payment method code to Mollie method code (const.py:68-75). The
 * reverse lookup is part of lib/payment-data.ts.
 */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  apple_pay: 'applepay',
  card: 'creditcard',
  bank_transfer: 'banktransfer',
  kbc_cbc: 'kbc',
  p24: 'przelewy24',
  sepa_direct_debit: 'directdebit',
};
