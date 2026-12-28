// ECPay provider constants.
// Source: Odoo 20 addons/payment_ecpay/const.py.

/** The primary payment method code activated by default. */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['card'];

/** Odoo payment method code -> ECPay payment method codes. const.py:5-14 */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, readonly string[]>> = {
  card: ['Credit'],
  bank_transfer: ['ATM'],
  wechat_pay: ['WechatPay'],
  apple_pay: ['ApplePay'],
  google_pay: ['GooglePay'],
  cvs: ['CVS', 'BARCODE'],
  jkopay: ['JKOPAY'],
  twqr: ['TWQR'],
};

/** ECPay response PaymentType -> Odoo payment method code. const.py:17-48 */
export const PAYMENT_METHODS_RESPONSE_MAPPING: Readonly<Record<string, string>> = {
  Credit_CreditCard: 'card',
  ATM_TAISHIN: 'bank_transfer',
  ATM_ESUN: 'bank_transfer',
  ATM_BOT: 'bank_transfer',
  ATM_FUBON: 'bank_transfer',
  ATM_CHINATRUST: 'bank_transfer',
  ATM_FIRST: 'bank_transfer',
  ATM_LAND: 'bank_transfer',
  ATM_CATHAY: 'bank_transfer',
  ATM_TACHONG: 'bank_transfer',
  ATM_PANHSIN: 'bank_transfer',
  CVS_CVS: 'cvs',
  CVS_OK: 'cvs',
  CVS_FAMILY: 'cvs',
  CVS_HILIFE: 'cvs',
  CVS_IBON: 'cvs',
  BARCODE_BARCODE: 'cvs',
  WebATM_TAISHIN: 'bank_transfer',
  WebATM_ESUN: 'bank_transfer',
  WebATM_BOT: 'bank_transfer',
  WebATM_FUBON: 'bank_transfer',
  WebATM_CHINATRUST: 'bank_transfer',
  WebATM_FIRST: 'bank_transfer',
  WebATM_CATHAY: 'bank_transfer',
  WebATM_MEGA: 'bank_transfer',
  WebATM_LAND: 'bank_transfer',
  WebATM_TACHONG: 'bank_transfer',
  WebATM_SINOPAC: 'bank_transfer',
  TWQR_OPAY: 'twqr',
  DigitalPayment_IPASS: 'jkopay',
};

/** ECPay return code groups by transaction state. const.py:53-55 */
export const SUCCESS_CODE_MAPPING: Readonly<Record<'done', readonly string[]>> = {
  done: ['1'],
};

/** Checkout return route. const.py:58 */
export const PAYMENT_RETURN_ROUTE = '/payment/ecpay/return';

/** Webhook route. const.py:59 */
export const WEBHOOK_ROUTE = '/payment/ecpay/webhook';

/** ECPay language code by Odoo language. const.py:62-65 */
export const LANGUAGE_CODES_MAPPING: Readonly<Record<string, string>> = {
  en_US: 'ENG',
  zh_CN: 'CHI',
};
