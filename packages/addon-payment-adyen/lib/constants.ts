// Pure port of the Odoo 20 `payment_adyen` constants.
// Source: odoo-old/addons/payment_adyen/const.py:6-66. Fields, views, data
// files and translations stay with the caller; these are plain values.

/** Adyen API endpoints and their API version (:6-17). */
export const API_ENDPOINT_VERSIONS = {
  '/disable': 68, // Recurring API; unused - to remove
  '/paymentMethods': 71, // Checkout API
  '/payments': 71,
  '/payments/details': 71,
  '/payments/{}/cancels': 71,
  '/payments/{}/captures': 71,
  '/payments/{}/refunds': 71,
} as const;

export type AdyenEndpoint = keyof typeof API_ENDPOINT_VERSIONS;

/**
 * Adyen-specific decimals for ISO 4217 codes where Adyen does not follow the
 * ISO norm (:19). Absent codes use the currency's own decimal places.
 */
export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  CLP: 2,
  CVE: 0,
  IDR: 0,
  ISK: 2,
};

/** Default primary payment methods to activate (:22). */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** Odoo payment method code -> Adyen payment method code (:25-54). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  ach_direct_debit: 'ach',
  apple_pay: 'applepay',
  bacs_direct_debit: 'directdebit_GB',
  bancontact_card: 'bcmc',
  bancontact: 'bcmc_mobile',
  cash_app_pay: 'cashapp',
  gopay: 'gopay_wallet',
  becs_direct_debit: 'au_becs_debit',
  afterpay: 'afterpaytouch',
  klarna_pay_over_time: 'klarna_account',
  momo: 'momo_wallet',
  napas_card: 'momo_atm',
  paytrail: 'ebanking_FI',
  online_banking_czech_republic: 'onlineBanking_CZ',
  online_banking_india: 'onlinebanking_IN',
  fpx: 'molpay_ebanking_fpx_MY',
  p24: 'onlineBanking_PL',
  mastercard: 'mc',
  online_banking_slovakia: 'onlineBanking_SK',
  online_banking_thailand: 'molpay_ebanking_TH',
  open_banking: 'paybybank',
  samsung_pay: 'samsungpay',
  sepa_direct_debit: 'sepadirectdebit',
  unionpay: 'cup',
  wallets_india: 'wallet_IN',
  wechat_pay: 'wechatpayQR',
};

/** Adyen result code -> Odoo transaction state (:56-66). */
export const RESULT_CODES_MAPPING = {
  pending: [
    'ChallengeShopper',
    'IdentifyShopper',
    'Pending',
    'PresentToShopper',
    'Received',
    'RedirectShopper',
  ],
  done: ['Authorised'],
  cancel: ['Cancelled'],
  error: ['Error'],
  refused: ['Refused'],
} as const;

export type AdyenResultState = keyof typeof RESULT_CODES_MAPPING;

/** The Odoo transaction state a result code maps to, or null if unknown. */
export function getResultState(resultCode: string): AdyenResultState | null {
  for (const state of Object.keys(RESULT_CODES_MAPPING) as AdyenResultState[]) {
    if ((RESULT_CODES_MAPPING[state] as readonly string[]).includes(resultCode)) return state;
  }
  return null;
}
