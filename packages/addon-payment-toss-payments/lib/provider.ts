// Pure ports of the payment.provider decisions of payment_toss_payments.
// Source: odoo-old/addons/payment_toss_payments/models/payment_provider.py
//   _get_supported_currencies                             :39-46
//   _compute_toss_payments_webhook_url                    :48-49
//   _check_available_currency_ids_only_contains_supported :53-57
//   _get_default_payment_method_codes                     :61-66
//   _toss_payments_get_inline_form_values                 :70-85
//   _build_request_url                                   :89-94
//   _build_request_headers                               :96-103
//   _build_request_auth                                  :105-109
//   _parse_response_error                                :111-116
// Fields, recordsets and the HTTP layer stay with the caller.

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  SUPPORTED_CURRENCY,
  WEBHOOK_ROUTE,
} from './const';
import { pythonText } from './python-values';
import { urljoin } from './url';

/** The Toss Payments API host (payment_provider.py:94). */
export const TOSS_API_BASE_URL = 'https://api.tosspayments.com/';

/**
 * `_get_supported_currencies` (:39-46): for Toss Payments only the KRW
 * currency survives; other providers keep the currencies of the super call.
 * `supportedCurrencyNames` is the super result as plain names, in order.
 */
export function getSupportedCurrencyNames(
  providerCode: string,
  supportedCurrencyNames: readonly string[],
): readonly string[] {
  if (providerCode !== PROVIDER_CODE) {
    return supportedCurrencyNames;
  }
  return supportedCurrencyNames.filter((name) => name === SUPPORTED_CURRENCY);
}

/** `_compute_toss_payments_webhook_url` (:48-49): base URL joined with the webhook route. */
export function getWebhookUrl(baseUrl: string): string {
  return urljoin(baseUrl, WEBHOOK_ROUTE);
}

/**
 * `_check_available_currency_ids_only_contains_supported_currencies`
 * (:53-57): Odoo compares the available-currency recordset with the KRW
 * record, so exactly one currency, KRW, is allowed. Returns Odoo's message or
 * null when the constraint passes.
 */
export function checkAvailableCurrencies(
  availableCurrencyIds: readonly number[],
  krwCurrencyId: number,
): string | null {
  if (availableCurrencyIds.length === 1 && availableCurrencyIds[0] === krwCurrencyId) {
    return null;
  }
  return 'Currencies other than KRW are not supported.';
}

/**
 * `_get_default_payment_method_codes` (:61-66): Toss Payments activates the
 * card method by default; other providers keep the super result.
 */
export function getDefaultPaymentMethodCodes(
  providerCode: string,
  fallbackCodes: ReadonlySet<string>,
): ReadonlySet<string> {
  if (providerCode !== PROVIDER_CODE) {
    return fallbackCodes;
  }
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/** `const.PAYMENT_METHODS_MAPPING.get(pm_code, pm_code)` (const.py:19, payment_provider.py:83). */
export function getTossPaymentMethodCode(paymentMethodCode: string): string {
  return PAYMENT_METHODS_MAPPING[paymentMethodCode] ?? paymentMethodCode;
}

/** The JSON payload built by `_toss_payments_get_inline_form_values` (:81-85). */
export interface TossInlineFormValues {
  /** `toss_payments_client_key` (a Char, so a string or null). */
  readonly client_key: string | null;
  /** The Toss Payments code of the selected payment method. */
  readonly toss_payments_pm_code: string;
}

/**
 * `_toss_payments_get_inline_form_values` (:70-85): the values the payment
 * window needs. Odoo returns `json.dumps(...)`; serialization stays with the
 * caller.
 */
export function getInlineFormValues(
  clientKey: string | null,
  paymentMethodCode: string,
): TossInlineFormValues {
  return {
    client_key: clientKey,
    toss_payments_pm_code: getTossPaymentMethodCode(paymentMethodCode),
  };
}

/** `_build_request_url` (:89-94): the endpoint joined to the Toss Payments API host. */
export function buildRequestUrl(endpoint: string): string {
  return urljoin(TOSS_API_BASE_URL, endpoint);
}

/** The payload keys the idempotency header reads (payment_provider.py:102). */
export interface RequestPayload {
  readonly orderId?: unknown;
  readonly paymentKey?: unknown;
}

/**
 * `_build_request_headers` (:96-103): a POST request carries the
 * `Idempotency-Key` `{orderId}:{paymentKey}`; any other method has no headers.
 * Python interpolates missing values as "None".
 */
export function buildRequestHeaders(
  method: string,
  payload: RequestPayload,
): Readonly<Record<string, string>> {
  if (method === 'POST') {
    return {
      'Idempotency-Key': `${pythonText(payload.orderId)}:${pythonText(payload.paymentKey)}`,
    };
  }
  return {};
}

/**
 * `_build_request_auth` (:105-109): HTTP basic auth is the secret key as
 * username with an empty password.
 */
export function buildRequestAuth(secretKey: string): readonly [string, string] {
  return [secretKey, ''];
}

/** The parsed JSON body `_parse_response_error` indexes (payment_provider.py:116). */
export interface TossErrorResponse {
  readonly message: string;
  readonly code: string;
}

/**
 * `_parse_response_error` (:111-116): Odoo formats the provider message with
 * its code: `{message} ({code})`. Parsing the JSON body is the caller's.
 */
export function parseResponseError(response: TossErrorResponse): string {
  return `${response.message} (${response.code})`;
}
