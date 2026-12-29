// QFPay payment form behavior.
// Source: addons/payment_qfpay/static/src/interactions/payment_form.js and
// static/src/qfpay_wallet_dialog/qfpay_wallet_dialog.js (Odoo 20 @
// 67611077d3ee).

import { QFPAY_PROVIDER_CODE } from './const';

import type { QfpayProcessingValues } from './intent';

/** The dialog title passed to `_displayErrorDialog` (payment_form.js). */
export const PAYMENT_ERROR_TITLE = 'Payment Error';

/**
 * `_prepareInlineForm` (payment_form.js): QFPay uses the direct flow; null
 * means the caller delegates to super().
 */
export function prepareInlineFormFlow(providerCode: string): 'direct' | null {
  return providerCode === QFPAY_PROVIDER_CODE ? 'direct' : null;
}

/** The props `QFPayWalletDialog` receives (payment_form.js). */
export interface WalletDialogProps {
  readonly sdkUrl: string;
  readonly sdkEnv: string;
  readonly sdkRegion: string;
  readonly pickerPaymentType: string;
  readonly paymentIntent: string;
  readonly outTradeNo: string;
  readonly txamt: string;
  readonly txcurrcd: string;
  readonly returnUrl: string;
}

/** `_processDirectFlow` (payment_form.js): processing values to dialog props. */
export function walletDialogProps(values: QfpayProcessingValues): WalletDialogProps {
  return {
    sdkUrl: values.sdk_url,
    sdkEnv: values.sdk_env,
    sdkRegion: values.sdk_region,
    pickerPaymentType: values.picker_payment_type,
    paymentIntent: values.payment_intent,
    outTradeNo: values.out_trade_no,
    txamt: values.txamt,
    txcurrcd: values.txcurrcd,
    returnUrl: values.return_url,
  };
}

/** `_processDirectFlow` error path: `error?.message || _t("An unexpected…")`. */
export function paymentErrorMessage(error: unknown): string {
  const message = (error as { readonly message?: unknown } | null | undefined)?.message;
  return typeof message === 'string' && message
    ? message
    : 'An unexpected error occurred during payment.';
}
