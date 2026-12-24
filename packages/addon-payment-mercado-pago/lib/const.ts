// Port of payment_mercado_pago/const.py (Odoo 20 @ 67611077d3ee).
// The LazyTranslate wrappers are dropped: the messages are the English msgids
// and translation stays with the caller.

export type TransactionState = 'pending' | 'done' | 'canceled' | 'error';

export const PROVIDER_CODE = 'mercado_pago';
export const PROVIDER_NAME = 'Mercado Pago';

/** The Odoo proxy that holds the Mercado Pago OAuth credentials (const.py:7). */
export const PROXY_URL = 'https://mercadopago.api.odoo.com/api/mercado_pago/';
/** Mercado Pago's own API host (payment_provider.py:265). */
export const API_URL = 'https://api.mercadopago.com';

export const PAYMENT_RETURN_ROUTE = '/payment/mercado_pago/return';
export const OAUTH_RETURN_ROUTE = '/payment/mercado_pago/oauth/return';
export const WEBHOOK_ROUTE = '/payment/mercado_pago/webhook';

/**
 * The countries supported by Mercado Pago (const.py:15, a Python set). The
 * list is sorted so domains built from it are deterministic; Odoo's set has
 * no order.
 */
export const SUPPORTED_COUNTRIES: readonly string[] = ['AR', 'BR', 'CL', 'CO', 'MX', 'PE', 'UY'];

export function isSupportedCountry(countryCode: string | null | undefined): boolean {
  return countryCode != null && SUPPORTED_COUNTRIES.includes(countryCode);
}

/**
 * Country code to Mercado Pago Bricks locale (const.py:21-29). The locale is
 * bound to the country, not the language.
 */
export const COUNTRY_LOCALES: Readonly<Record<string, string>> = {
  AR: 'es-AR',
  BR: 'pt-BR',
  CL: 'es-CL',
  CO: 'es-CO',
  MX: 'es-MX',
  PE: 'es-PE',
  UY: 'es-UY',
};

/** Country code to currency code (const.py:32-40). */
export const CURRENCY_MAPPING: Readonly<Record<string, string>> = {
  AR: 'ARS', // Argentina - Argentine Peso
  BR: 'BRL', // Brazil - Brazilian Real
  CL: 'CLP', // Chile - Chilean Peso
  CO: 'COP', // Colombia - Colombian Peso
  MX: 'MXN', // Mexico - Mexican Peso
  PE: 'PEN', // Peru - Peruvian Sol
  UY: 'UYU', // Uruguay - Uruguayan Peso
};

/**
 * Currencies whose Mercado Pago minor units deviate from ISO 4217
 * (const.py:45). The ISO minor units themselves belong to the `payment`
 * addon and are an input of `convertAmount`.
 */
export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = { COP: 0, HNL: 0, NIO: 0 };

/** The default primary payment methods to activate (const.py:48, a set). */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['card'];

/** Generic payment method code to Mercado Pago payment type codes (const.py:51-56). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  card: 'debit_card,credit_card,prepaid_card',
  paypal: 'digital_wallet',
  mastercard: 'master',
  mercado_pago_wallet: 'mercado_pago',
};

/** Transaction state to Mercado Pago payment statuses (const.py:60-65). */
export const TRANSACTION_STATUS_MAPPING = {
  pending: ['pending', 'in_process', 'in_mediation', 'authorized'],
  done: ['approved', 'refunded'],
  canceled: ['cancelled', 'null'],
  error: ['rejected'],
} as const satisfies Readonly<Record<TransactionState, readonly string[]>>;

/** Mercado Pago error state to the message shown to the customer (const.py:69-115). */
export const ERROR_MESSAGE_MAPPING: Readonly<Record<string, string>> = {
  accredited:
    'Your payment has been credited. In your summary you will see the charge as a statement descriptor.',
  pending_contingency:
    "We are processing your payment. Don't worry, in less than 2 business days, we will notify you by e-mail if your payment has been credited.",
  pending_review_manual:
    "We are processing your payment. Don't worry, less than 2 business days we will notify you by e-mail if your payment has been credited or if we need more information.",
  cc_rejected_bad_filled_card_number: 'Check the card number.',
  cc_rejected_bad_filled_date: 'Check expiration date.',
  cc_rejected_bad_filled_other: 'Check the data.',
  cc_rejected_bad_filled_security_code: 'Check the card security code.',
  cc_rejected_blacklist: 'We were unable to process your payment, please use another card.',
  cc_rejected_call_for_authorize: 'You must authorize the payment with this card.',
  cc_rejected_card_disabled:
    'Call your card issuer to activate your card or use another payment method. The phone number is on the back of your card.',
  cc_rejected_card_error:
    'We were unable to process your payment, please check your card information.',
  cc_rejected_duplicated_payment:
    'You have already made a payment for that value. If you need to pay again, use another card or another payment method.',
  cc_rejected_high_risk: 'We were unable to process your payment, please use another card.',
  cc_rejected_insufficient_amount: 'Your card has not enough funds.',
  cc_rejected_invalid_installments:
    'This payment method does not process payments in installments.',
  cc_rejected_max_attempts:
    'You have reached the limit of allowed attempts. Choose another card or other means of payment.',
  cc_rejected_other_reason: 'Payment was not processed, use another card or contact issuer.',
};

/** The platform id sent on every API request (payment_provider.py:286). */
export const PLATFORM_ID = 'dev_cdf1cfac242111ef9fdebe8d845d0987';
