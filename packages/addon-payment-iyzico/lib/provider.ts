// Payment provider decisions: supported currencies, default payment methods
// and the Iyzico response parsing.
//
// Source: odoo-old/addons/payment_iyzico/models/payment_provider.py
// (_get_supported_currencies, _get_default_payment_method_codes,
// _parse_response_error, _parse_response_content) and const.py,
// Odoo 20 @ 67611077d3ee. Recordsets and HTTP responses stay in the caller:
// these functions take plain values and return decisions.

import { DEFAULT_PAYMENT_METHOD_CODES, PROVIDER_CODE, SUPPORTED_CURRENCIES } from './const';

/** A parsed JSON response body. */
export type PaymentResponse = Readonly<Record<string, unknown>>;

/**
 * _get_supported_currencies: for Iyzico, keep only the currencies whose ISO
 * 4217 name is supported; any other provider keeps its currencies untouched.
 * Odoo filters a recordset, so the input order is preserved.
 */
export function filterSupportedCurrencies(
  providerCode: string,
  currencyNames: readonly string[],
  supported: readonly string[] = SUPPORTED_CURRENCIES,
): readonly string[] {
  if (providerCode !== PROVIDER_CODE) {
    return [...currencyNames];
  }
  const supportedNames = new Set(supported);
  return currencyNames.filter((name) => supportedNames.has(name));
}

/**
 * _get_default_payment_method_codes: Iyzico activates its card method by
 * default; any other provider keeps the fallback codes.
 */
export function defaultPaymentMethodCodes(
  providerCode: string,
  fallback: readonly string[],
): readonly string[] {
  if (providerCode !== PROVIDER_CODE) {
    return [...fallback];
  }
  return [...DEFAULT_PAYMENT_METHOD_CODES];
}

/**
 * _parse_response_error: the provider's errorMessage, null when absent.
 * Odoo returns whatever .get() yields; a non-string is stringified here.
 */
export function parseResponseError(content: PaymentResponse): string | null {
  const message = content.errorMessage;
  if (message === undefined || message === null) {
    return null;
  }
  return typeof message === 'string' ? message : String(message);
}

/** The decision of _parse_response_content. */
export type ResponseContentResult =
  | { readonly ok: true; readonly content: PaymentResponse }
  | { readonly ok: false; readonly errorMessage: string | null };

/**
 * _parse_response_content: a 'success' status returns the content; anything
 * else is a rejection carrying the provider error message. Odoo raises a
 * ValidationError there; the caller builds the (translated) error.
 */
export function parseResponseContent(content: PaymentResponse): ResponseContentResult {
  if (content.status !== 'success') {
    return { ok: false, errorMessage: parseResponseError(content) };
  }
  return { ok: true, content };
}
