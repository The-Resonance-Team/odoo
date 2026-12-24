// Constants copied from payment_asiapay/const.py (Odoo 20 @ 67611077d3ee).
// They are plain data: no ORM, HTTP or translation.

/**
 * AsiaPay form endpoints per environment and brand (const.py:3-16).
 * `_asiapay_get_api_url` falls back to the paydollar URL of the environment
 * when the brand has no entry (the test environment has no bimopay entry).
 */
export const API_URLS: Readonly<Record<'production' | 'test', Readonly<Record<string, string>>>> =
  Object.freeze({
    production: Object.freeze({
      pesopay: 'https://www.pesopay.com/b2c2/eng/payment/payForm.jsp',
      siampay: 'https://www.siampay.com/b2c2/eng/payment/payForm.jsp',
      bimopay: 'https://www.bimopay.com/b2c2/eng/payment/payForm.jsp',
      paydollar: 'https://www.paydollar.com/b2c2/eng/payment/payForm.jsp',
    }),
    test: Object.freeze({
      pesopay: 'https://test.pesopay.com/b2cDemo/eng/payment/payForm.jsp',
      siampay: 'https://test.siampay.com/b2cDemo/eng/payment/payForm.jsp',
      paydollar: 'https://test.paydollar.com/b2cDemo/eng/payment/payForm.jsp',
    }),
  });

/**
 * Currency ISO 4217 codes to AsiaPay currency codes (const.py:18-45).
 */
export const CURRENCY_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  AED: '784',
  AUD: '036',
  BND: '096',
  CAD: '124',
  CNY: '156',
  EUR: '978',
  GBP: '826',
  HKD: '344',
  IDR: '360',
  INR: '356',
  JPY: '392',
  KRW: '410',
  MOP: '446',
  MYR: '458',
  NZD: '554',
  PHP: '608',
  SAR: '682',
  SGD: '702',
  THB: '764',
  TWD: '901',
  USD: '840',
  VND: '704',
});

/**
 * Country codes and IETF language tags to AsiaPay language codes
 * (const.py:47-62). An unlisted tag falls back to its country code prefix.
 */
export const LANGUAGE_CODES_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  en: 'E',
  zh_HK: 'C',
  zh_TW: 'C',
  zh_CN: 'X',
  ja_JP: 'J',
  th_TH: 'T',
  fr: 'F',
  de: 'G',
  ru_RU: 'R',
  es: 'S',
  vi_VN: 'S',
});

/** The primary payment methods activated by default (const.py:64-65). */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = Object.freeze(['card']);

/** Generic payment method codes to AsiaPay codes (const.py:67-124). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  alipay: 'ALIPAY',
  alipay_hk: 'ALIPAYHKONL',
  amex: 'AMEX',
  apple_pay: 'APPLEPAY',
  atome: 'ATOME',
  bangkok_bank: 'IBANKING',
  bpi: 'BPI',
  boa: 'KRUNGSRIONLINE',
  card: 'CC',
  cimb: 'CIMBCLICK',
  dana: 'DANA',
  duitnow: 'DuitNow',
  diners: 'Diners',
  enets: 'ENETS',
  enetsbanking: 'ENETSBANKING',
  enetsqr: 'ENETSQR',
  eximbay: 'Eximbay',
  fps: 'FPS',
  gcash: 'GCash',
  google_pay: 'GOOGLE',
  hoolah: 'HOOLAH',
  humm: 'humm',
  jkopay: 'JKOPAY',
  jcb: 'JCB',
  krungthai_bank: 'KTB',
  linepay: 'LINEPAY',
  maya: 'PayMaya',
  mastercard: 'Master',
  masterpass: 'MP',
  maybank: 'M2U',
  momo: 'MOMOPAY',
  octopus: 'OCTOPUS',
  ovo: 'OVO',
  pace: 'Pace',
  paypal: 'PAYPAL',
  pay_id: 'PAYID',
  paymaya: 'PayMaya',
  payme: 'PayMe',
  payu: 'PAYU',
  poli: 'POLI',
  qris: 'QRIS',
  samsung_pay: 'SAMSUNG',
  shopeepay: 'SHOPEEPAY',
  tendopay: 'TendoPay',
  touch_n_go: 'TouchnGo',
  truemoney: 'TRUEMONEY',
  ttb: 'TMB',
  unionpay: 'CHINAPAY',
  visa: 'VISA',
  wechat_pay: 'WECHATONL',
  zip: 'ZIPPAY',
  zippay: 'ZIPPAY',
  tenpay: 'TENPAY',
  welend: 'WELEND',
  tmb: 'TMB',
});

/**
 * The keys of the values used to compute the secure hash (const.py:126-129).
 * Order matters: the signing string joins the values in this order.
 */
export const SIGNATURE_KEYS: Readonly<Record<'outgoing' | 'incoming', readonly string[]>> =
  Object.freeze({
    outgoing: Object.freeze(['merchantId', 'orderRef', 'currCode', 'amount', 'payType']),
    incoming: Object.freeze([
      'src',
      'prc',
      'successcode',
      'Ref',
      'PayRef',
      'Cur',
      'Amt',
      'payerAuth',
    ]),
  });

/** AsiaPay success codes to transaction outcome (const.py:131-132). */
export const SUCCESS_CODE_MAPPING: Readonly<Record<'done' | 'error', readonly string[]>> =
  Object.freeze({
    done: Object.freeze(['0']),
    error: Object.freeze(['1']),
  });
