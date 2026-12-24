// QFPay constants.
// Source: addons/payment_qfpay/const.py (Odoo 20 @ 67611077d3ee).

/** The payment.provider code this addon registers. */
export const QFPAY_PROVIDER_CODE = 'qfpay';

/** Routes for QFPay redirection and webhook (`const.py:6-7`). */
export const PAYMENT_RETURN_ROUTE = '/payment/qfpay/return';
export const WEBHOOK_ROUTE = '/payment/qfpay/webhook';

/**
 * The currencies supported by QFPay, in ISO 4217 format (`const.py:10-23`).
 * Odoo keeps a tuple; the rewrite freezes a readonly array.
 */
export const SUPPORTED_CURRENCIES = Object.freeze([
  'HKD',
  'CNY',
  'USD',
  'AED',
  'EUR',
  'IDR',
  'JPY',
  'MMK',
  'MYR',
  'SGD',
  'THB',
  'CAD',
  'AUD',
] as const);

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

/** The codes of the default primary payment methods to activate (`const.py:26-34`). */
export const DEFAULT_PAYMENT_METHOD_CODES = Object.freeze([
  'alipay',
  'alipay_hk',
  'wechat_pay',
  'unionpay',
  'fps',
  'payme',
  'card',
] as const);

/** Mapping of payment method codes to QFPay codes, for the payment intent (`const.py:37-45`). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  alipay: '801101',
  alipay_hk: '801514',
  card: '802801',
  fps: '802001',
  payme: '805814',
  unionpay: '800714',
  wechat_pay: '800212',
});

/**
 * Mapping of payment method codes to UI picker type codes for the QFPay
 * Element SDK (`const.py:48-56`).
 */
export const PAYMENT_METHODS_SDK_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  alipay: 'Alipay',
  alipay_hk: 'AlipayHK',
  card: 'VisaMasterCardPayment',
  fps: 'FPS',
  payme: 'PayMe',
  unionpay: 'UnionPay',
  wechat_pay: 'WeChat',
});

/** One QFPay Element SDK configuration (`const.py:59-69`). */
export interface SdkConfig {
  readonly sdk_url: string;
  readonly sdk_env: string;
  readonly sdk_region: string;
}

/** The QFPay Element SDK configuration, by environment (`const.py:59-69`). */
export const SDK_CONFIG: Readonly<Record<'live' | 'test', SdkConfig>> = Object.freeze({
  live: Object.freeze({
    sdk_url: 'https://cdn-hk.qfapi.com/qfpay_element/qfpay.js',
    sdk_env: 'prod',
    sdk_region: 'hk',
  }),
  test: Object.freeze({
    sdk_url: 'https://cdn-int.qfapi.com/qfpay_element/qfpay.js',
    sdk_env: 'qa',
    sdk_region: 'qa',
  }),
});

/** The notification types handled by the webhook (`const.py:72`). */
export const HANDLED_WEBHOOK_EVENTS = Object.freeze(['payment'] as const);

export type PaymentStatus = 'done' | 'pending' | 'cancel' | 'error';

/** Mapping of transaction states to QFPay payment statuses (`const.py:76-82`). */
export const PAYMENT_STATUS_MAPPING: Readonly<Record<PaymentStatus, readonly string[]>> =
  Object.freeze({
    done: Object.freeze(['0000']),
    pending: Object.freeze(['1143', '1145', '1298']),
    cancel: Object.freeze(['1142', '1181', '1263', '1264']),
    error: Object.freeze([
      '1147',
      '1201',
      '1202',
      '1203',
      '1204',
      '1205',
      '1212',
      '1294',
      '1297',
      '2005',
    ]),
  });

/** `payment.provider.code` selection add and ondelete (`payment_provider.py:15`). */
export const PROVIDER_CODE_SELECTION = Object.freeze({ qfpay: 'QFPay' });
export const PROVIDER_CODE_ONDELETE = Object.freeze({ qfpay: 'set default' });

/** One ORM field declaration as metadata (`payment_provider.py:17-20`). */
export interface ProviderFieldSpec {
  readonly name: string;
  readonly type: 'char';
  readonly requiredIfProvider: string;
  readonly copy: boolean;
  readonly groups?: string;
}

/** The two credential fields; view labels and widgets stay in the caller. */
export const QFPAY_PROVIDER_FIELDS: readonly ProviderFieldSpec[] = Object.freeze([
  Object.freeze({
    name: 'qfpay_app_code',
    type: 'char' as const,
    requiredIfProvider: 'qfpay',
    copy: false,
  }),
  Object.freeze({
    name: 'qfpay_app_key',
    type: 'char' as const,
    requiredIfProvider: 'qfpay',
    copy: false,
    groups: 'base.group_system',
  }),
]);
