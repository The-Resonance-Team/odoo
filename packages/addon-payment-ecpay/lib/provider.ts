// ECPay provider decisions.
// Source: Odoo 20 addons/payment_ecpay/models/payment_provider.py.

import { DEFAULT_PAYMENT_METHOD_CODES } from './const';

/** The ECPay provider code. */
export const ECPAY_PROVIDER_CODE = 'ecpay';

/** Production AIO checkout endpoint. payment_provider.py:35 */
export const ECPAY_PRODUCTION_API_URL = 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';

/** Stage AIO checkout endpoint. payment_provider.py:36 */
export const ECPAY_STAGE_API_URL = 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';

/**
 * `_get_default_payment_method_codes` (payment_provider.py:24-28):
 * ECPay activates the card payment method by default.
 */
export function getEcpayDefaultPaymentMethodCodes(): readonly string[] {
  return [...DEFAULT_PAYMENT_METHOD_CODES];
}

/**
 * `_ecpay_get_api_url` (payment_provider.py:30-38):
 * the production or stage AIO checkout URL depending on provider state.
 */
export function getEcpayApiUrl(isLive: boolean): string {
  return isLive ? ECPAY_PRODUCTION_API_URL : ECPAY_STAGE_API_URL;
}
