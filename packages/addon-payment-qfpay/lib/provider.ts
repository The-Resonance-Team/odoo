// payment.provider QFPay overrides.
// Source: addons/payment_qfpay/models/payment_provider.py:10-104 (Odoo 20 @
// 67611077d3ee).

import { DEFAULT_PAYMENT_METHOD_CODES, QFPAY_PROVIDER_CODE, SUPPORTED_CURRENCIES } from './const';
import { calculateSignature, type SignaturePayload } from './signature';
import { joinUrl } from './url';

/** The QFPay Element API hosts (`payment_provider.py:88-93`). */
export const QFPAY_API_URLS = Object.freeze({
  live: 'https://openapi-hk.qfapi.com',
  test: 'https://openapi-int.qfapi.com',
});

/**
 * `_get_supported_currencies` (payment_provider.py:24-31): QFPay keeps only
 * its supported currencies; another provider keeps the super() result.
 */
export function getSupportedCurrencies(
  providerCode: string,
  availableCurrencyNames: readonly string[],
): readonly string[] {
  if (providerCode !== QFPAY_PROVIDER_CODE) {
    return availableCurrencyNames;
  }
  const supported = new Set<string>(SUPPORTED_CURRENCIES);
  return availableCurrencyNames.filter((name) => supported.has(name));
}

/**
 * `_check_currency_is_supported` (payment_provider.py:35-45): the English
 * source message of the ValidationError, or null when the provider is valid.
 * Translations stay in the caller.
 */
export function checkCurrencyIsSupported(
  providerCode: string,
  availableCurrencyNames: readonly string[],
): string | null {
  if (providerCode !== QFPAY_PROVIDER_CODE) {
    return null;
  }
  if (availableCurrencyNames.length === 0) {
    return 'At least one currency must be selected for QFPay.';
  }
  const supported = new Set<string>(SUPPORTED_CURRENCIES);
  if (availableCurrencyNames.some((name) => !supported.has(name))) {
    return 'Only currencies supported by QFPay can be selected.';
  }
  return null;
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:49-54): QFPay's
 * frozenset as a fresh Set; null means the caller falls back to super().
 */
export function getDefaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  if (providerCode !== QFPAY_PROVIDER_CODE) {
    return null;
  }
  return new Set(DEFAULT_PAYMENT_METHOD_CODES);
}

/** `_build_request_url` (payment_provider.py:80-94), QFPay branch. */
export function buildRequestUrl(endpoint: string, isLive: boolean): string {
  return joinUrl(isLive ? QFPAY_API_URLS.live : QFPAY_API_URLS.test, endpoint);
}

/** The QFPay authentication headers (`payment_provider.py:96-104`). */
export interface RequestHeaders {
  readonly 'X-QF-APPCODE': string;
  readonly 'X-QF-SIGN': string;
  readonly 'X-QF-SIGNTYPE': 'MD5';
}

/** `_build_request_headers` (payment_provider.py:96-104), QFPay branch. */
export function buildRequestHeaders(
  payload: SignaturePayload | null | undefined,
  appCode: string,
  appKey: string,
): RequestHeaders {
  return {
    'X-QF-APPCODE': appCode,
    'X-QF-SIGN': calculateSignature(payload, appKey),
    'X-QF-SIGNTYPE': 'MD5',
  };
}

/** Parsed JSON response body. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** `_parse_response_error` (payment_provider.py:106-112): respmsg, else resperr. */
export function parseResponseError(responseData: JsonObject): string | undefined {
  const message =
    (responseData.respmsg as string | undefined) || (responseData.resperr as string | undefined);
  return message || undefined;
}

/** What `_parse_response_content` (payment_provider.py:114-125) decides. */
export type ResponseContentDecision =
  | { readonly status: 'accepted'; readonly content: JsonObject }
  | { readonly status: 'rejected'; readonly message: string };

/**
 * `_parse_response_content` (payment_provider.py:114-125): a non-'0000'
 * response code is a ValidationError whose message names the parsed error.
 */
export function parseResponseContent(responseContent: JsonObject): ResponseContentDecision {
  if (responseContent.respcd === '0000') {
    return { status: 'accepted', content: responseContent };
  }
  return {
    status: 'rejected',
    message: `The payment provider rejected the request.\n${parseResponseError(responseContent) ?? 'None'}`,
  };
}
