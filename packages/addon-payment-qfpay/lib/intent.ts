// QFPay payment intent and processing values.
// Source: addons/payment_qfpay/models/payment_transaction.py:60-108 (Odoo 20
// @ 67611077d3ee).

import {
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHODS_SDK_MAPPING,
  PAYMENT_RETURN_ROUTE,
  SDK_CONFIG,
  WEBHOOK_ROUTE,
} from './const';
import { joinUrl, urlencode } from './url';

import type { SdkConfig } from './const';

/** `const.SDK_CONFIG['live' if provider.is_live else 'test']`. */
export function sdkConfig(isLive: boolean): SdkConfig {
  return SDK_CONFIG[isLive ? 'live' : 'test'];
}

/** `const.PAYMENT_METHODS_MAPPING[code]`; Odoo raises KeyError for a miss. */
export function paymentTypeCode(paymentMethodCode: string): string {
  const code = PAYMENT_METHODS_MAPPING[paymentMethodCode];
  if (code === undefined) {
    throw new Error(`no QFPay pay type for payment method ${paymentMethodCode}`);
  }
  return code;
}

/** `const.PAYMENT_METHODS_SDK_MAPPING[code]`; Odoo raises KeyError for a miss. */
export function sdkPickerType(paymentMethodCode: string): string {
  const code = PAYMENT_METHODS_SDK_MAPPING[paymentMethodCode];
  if (code === undefined) {
    throw new Error(`no QFPay SDK picker type for payment method ${paymentMethodCode}`);
  }
  return code;
}

/** The QFPay return URL, with the transaction reference as query parameter. */
export function buildReturnUrl(baseUrl: string, reference: string): string {
  return `${joinUrl(baseUrl, PAYMENT_RETURN_ROUTE)}?${urlencode({ out_trade_no: reference })}`;
}

/** The body of `/payment_element/v1/create_payment_intent` (payment_transaction.py:84-92). */
export interface PaymentIntentPayload {
  readonly txamt: string;
  readonly txcurrcd: string;
  readonly pay_type: string;
  readonly out_trade_no: string;
  readonly return_url: string;
  readonly failed_url: string;
  readonly notify_url: string;
}

export interface PaymentIntentInput {
  /** Already converted to minor units; Odoo sends `str(txamt)`. */
  readonly amountMinor: number | string;
  readonly currencyName: string;
  readonly paymentMethodCode: string;
  readonly reference: string;
  readonly baseUrl: string;
}

/** `_get_specific_processing_values` (payment_transaction.py:84-92), payload part. */
export function buildPaymentIntentPayload(input: PaymentIntentInput): PaymentIntentPayload {
  const returnUrl = buildReturnUrl(input.baseUrl, input.reference);
  return {
    txamt: String(input.amountMinor),
    txcurrcd: input.currencyName,
    pay_type: paymentTypeCode(input.paymentMethodCode),
    out_trade_no: input.reference,
    return_url: returnUrl,
    failed_url: returnUrl,
    notify_url: joinUrl(input.baseUrl, WEBHOOK_ROUTE),
  };
}

/** The provider-specific processing values consumed by the QFPay wallet dialog. */
export interface QfpayProcessingValues extends SdkConfig {
  readonly picker_payment_type: string;
  readonly payment_intent: string;
  readonly out_trade_no: string;
  readonly txamt: string;
  readonly txcurrcd: string;
  readonly return_url: string;
}

export interface ProcessingValuesInput {
  readonly isLive: boolean;
  readonly paymentMethodCode: string;
  readonly paymentIntent: string;
  readonly reference: string;
  readonly txamt: string;
  readonly currencyName: string;
  readonly returnUrl: string;
}

/** `_get_specific_processing_values` (payment_transaction.py:94-108), success part. */
export function buildProcessingValues(input: ProcessingValuesInput): QfpayProcessingValues {
  const sdk = sdkConfig(input.isLive);
  return {
    sdk_url: sdk.sdk_url,
    sdk_env: sdk.sdk_env,
    sdk_region: sdk.sdk_region,
    picker_payment_type: sdkPickerType(input.paymentMethodCode),
    payment_intent: input.paymentIntent,
    out_trade_no: input.reference,
    txamt: input.txamt,
    txcurrcd: input.currencyName,
    return_url: input.returnUrl,
  };
}

/** What `_get_specific_processing_values` does when the intent call fails. */
export interface TransactionProcessingError {
  readonly values: Readonly<Record<string, never>>;
  readonly errorMessage: string;
}

/**
 * `_get_specific_processing_values` (payment_transaction.py:93-96): the error
 * text is meant for `_set_error`, and the caller gets no processing values.
 */
export function processPaymentIntentError(error: unknown): TransactionProcessingError {
  return {
    values: {},
    errorMessage: error instanceof Error ? error.message : String(error),
  };
}
