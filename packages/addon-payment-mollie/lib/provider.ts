// Pure ports of the payment.provider overrides in
// payment_mollie/models/payment_provider.py (pinned 20.0, 67611077d3ee).

import { DEFAULT_PAYMENT_METHOD_CODES, PROVIDER_CODE, SUPPORTED_CURRENCIES } from './constants';

/**
 * _compute_feature_support_fields (:28-31): this addon turns tokenization on
 * for mollie only; every other provider keeps the base compute's value.
 */
export function supportsTokenization(providerCode: string): boolean {
  return providerCode === PROVIDER_CODE;
}

/**
 * _get_supported_currencies (:33-40): for mollie, keep the currencies whose
 * name is in const.SUPPORTED_CURRENCIES, preserving order. Other providers
 * get the base list unchanged.
 */
export function filterSupportedCurrencies(
  providerCode: string,
  currencyNames: readonly string[],
): readonly string[] {
  if (providerCode !== PROVIDER_CODE) {
    return currencyNames;
  }
  return currencyNames.filter((name) => SUPPORTED_CURRENCIES.includes(name));
}

/**
 * _get_default_payment_method_codes (:44-50): mollie's default primary
 * methods; other providers get the base codes.
 */
export function getDefaultPaymentMethodCodes(
  providerCode: string,
  baseCodes: readonly string[] = [],
): readonly string[] {
  return providerCode === PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : baseCodes;
}

export interface RequestHeaderInput {
  /** payment.provider.mollie_api_key. */
  readonly apiKey: string;
  /** base.module_payment_mollie.installed_version. */
  readonly moduleVersion: string;
  /** odoo.release.version. */
  readonly odooVersion: string;
}

/**
 * _build_request_headers (:60-72): the JSON headers, the bearer key and
 * Mollie's requested user-agent format.
 */
export function buildRequestHeaders(input: RequestHeaderInput): Readonly<Record<string, string>> {
  return {
    Accept: 'application/json',
    Authorization: `Bearer ${input.apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': `Odoo/${input.odooVersion} MollieNativeOdoo/${input.moduleVersion}`,
  };
}

/**
 * _parse_response_error (:74-79): the JSON body's detail, or an empty
 * message when the key is absent. Odoo's dict.get returns None for an
 * explicit null, so the port returns null too.
 */
export function parseResponseError(body: { readonly detail?: string | null }): string | null {
  return body.detail === undefined ? '' : body.detail;
}
