// Constants of the Xendit payment provider.
// Source: odoo-old/addons/payment_xendit/const.py (pinned 67611077d3ee).

/** `xendit`: the provider code (payment_provider.py:14). */
export const XENDIT_PROVIDER_CODE = 'xendit';

/** The Xendit API root (payment_provider.py:97). */
export const XENDIT_API_BASE_URL = 'https://api.xendit.co/';

/** The `api-version` of the v3 endpoints (payment_transaction.py:76, 278). */
export const XENDIT_V3_API_VERSION = '2024-11-11';

/** Controller routes (controllers/main.py:16-17) and the after-payment page (:82). */
export const XENDIT_WEBHOOK_URL = '/payment/xendit/webhook';
export const XENDIT_RETURN_URL = '/payment/xendit/return';
export const PAYMENT_STATUS_URL = '/payment/status';

/** The currencies supported by Xendit, in ISO 4217 format (const.py:4). */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'IDR',
  'MYR',
  'PHP',
  'SGD',
  'THB',
  'USD',
  'VND',
];

/**
 * Tokens created through the v3 Payment Tokens API are prefixed this way. Older tokens have no
 * prefix and must be charged through the legacy (v2) `credit_card_charges` endpoint (const.py:6-10).
 */
export const V3_TOKEN_ID_PREFIX = 'pt-';

/** The supported decimal places per currency (const.py:12-14). */
export const CURRENCY_DECIMALS: Readonly<Record<string, number>> = {
  IDR: 0,
  MYR: 0,
  PHP: 0,
  SGD: 0,
  THB: 0,
  USD: 0,
  VND: 0,
};

/** The codes of the default primary payment methods to activate (const.py:16-41). */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([
  // ID
  'card',
  'dana',
  'ovo',
  'qris',
  // MY
  'fpx',
  'touch_n_go',
  // TH
  'promptpay',
  'linepay',
  'shopeepay',
  // VN
  'appota',
  'zalopay',
  'vnptwallet',
  // SG
  'paynow',
]);

/**
 * The FPX bank options. Items suffixed with `_FPX` are for individual accounts and items
 * suffixed with `_BUSINESS` for business accounts; a webhook maps them back to `fpx`
 * (const.py:43-86).
 */
export const FPX_METHODS: readonly string[] = [
  'UOB_FPX',
  'PUBLIC_FPX',
  'AFFIN_FPX',
  'AGRO_FPX',
  'ALLIANCE_FPX',
  'AMBANK_FPX',
  'ISLAM_FPX',
  'MUAMALAT_FPX',
  'BOC_FPX',
  'RAKYAT_FPX',
  'BSN_FPX',
  'CIMB_FPX',
  'HLB_FPX',
  'HSBC_FPX',
  'KFH_FPX',
  'MAYB2E_FPX',
  'MAYB2U_FPX',
  'OCBC_FPX',
  'RHB_FPX',
  'SCH_FPX',
  'AFFIN_FPX_BUSINESS',
  'AGRO_FPX_BUSINESS',
  'ALLIANCE_FPX_BUSINESS',
  'AMBANK_FPX_BUSINESS',
  'ISLAM_FPX_BUSINESS',
  'MUAMALAT_FPX_BUSINESS',
  'BNP_FPX_BUSINESS',
  'CIMB_FPX_BUSINESS',
  'CITIBANK_FPX_BUSINESS',
  'DEUTSCHE_FPX_BUSINESS',
  'HLB_FPX_BUSINESS',
  'HSBC_FPX_BUSINESS',
  'RAKYAT_FPX_BUSINESS',
  'KFH_FPX_BUSINESS',
  'MAYB2E_FPX_BUSINESS',
  'OCBC_FPX_BUSINESS',
  'PUBLIC_FPX_BUSINESS',
  'RHB_FPX_BUSINESS',
  'SCH_FPX_BUSINESS',
  'UOB_FPX_BUSINESS',
];

/** Odoo payment method code to Xendit channel code (const.py:88-110). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  bank_bca: 'BCA_VIRTUAL_ACCOUNT',
  bank_permata: 'PERMATA_VIRTUAL_ACCOUNT',
  bni: 'BNI_VIRTUAL_ACCOUNT',
  bri: 'BRI_VIRTUAL_ACCOUNT',
  bsi: 'BSI_VIRTUAL_ACCOUNT',
  cimb_niaga: 'CIMB_VIRTUAL_ACCOUNT',
  mandiri: 'MANDIRI_VIRTUAL_ACCOUNT',
  vietcapital: 'VIETCAPITAL_VIRTUAL_ACCOUNT',
  vpb: 'VPB_VIRTUAL_ACCOUNT',
  woori: 'WOORI_VIRTUAL_ACCOUNT',
  bpi: 'BPI_DIRECT_DEBIT',
  card: 'CARDS',
  maya: 'PAYMAYA',
  wechat_pay: 'WECHATPAY',
  scb: 'SCB_MOBILE_BANKING',
  krungthai_bank: 'KTB_MOBILE_BANKING',
  bangkok_bank: 'BBL_MOBILE_BANKING',
  touch_n_go: 'TOUCHNGO',
  paynow: 'SGQR',
  KFH: 'KFH_FPX',
};

/** Odoo transaction state to the Xendit payment statuses that set it (const.py:112-118). */
export type PaymentStatusKey = 'draft' | 'pending' | 'done' | 'cancel' | 'error';

export const PAYMENT_STATUS_MAPPING: Readonly<Record<PaymentStatusKey, readonly string[]>> = {
  draft: [],
  pending: ['PENDING', 'ACTIVE', 'REQUIRES_ACTION'],
  done: ['SUCCEEDED', 'PAID', 'CAPTURED', 'COMPLETED'],
  cancel: ['CANCELLED', 'EXPIRED', 'CANCELED'],
  error: ['FAILED'],
};
