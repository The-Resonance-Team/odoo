// Provider-level pure behavior of the Xendit payment provider.
// Source: odoo-old/addons/payment_xendit/models/payment_provider.py (pinned 67611077d3ee).
//
// These functions decide the Xendit values only. The provider dispatch and the `super()`
// branches that Odoo calls for other providers are the caller's.

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  SUPPORTED_CURRENCIES,
  XENDIT_API_BASE_URL,
  XENDIT_PROVIDER_CODE,
} from './const';
import { urlJoin } from './urls';

export interface FeatureSupportFields {
  readonly supportTokenization: boolean;
}

/** _compute_feature_support_fields (37-41): Xendit supports tokenization. */
export function computeFeatureSupportFields(input: {
  readonly code: string;
  readonly supportTokenization: boolean;
}): FeatureSupportFields {
  if (input.code !== XENDIT_PROVIDER_CODE) {
    return { supportTokenization: input.supportTokenization };
  }
  return { supportTokenization: true };
}

/**
 * _get_supported_currencies (42-52): keep only the currencies Xendit supports. Odoo filters a
 * res.currency recordset; here the currency names (ISO codes) are plain strings.
 */
export function getSupportedCurrencies(
  code: string,
  currencyNames: readonly string[],
): readonly string[] {
  if (code !== XENDIT_PROVIDER_CODE) {
    return currencyNames;
  }
  return currencyNames.filter((name) => SUPPORTED_CURRENCIES.includes(name));
}

/**
 * _get_default_payment_method_codes (53-61): the codes to activate for Xendit, or `null` when
 * another provider is selected and the base implementation applies.
 */
export function getDefaultPaymentMethodCodes(code: string): ReadonlySet<string> | null {
  return code === XENDIT_PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

/**
 * _get_validation_currency (62-78): Xendit channels are activated per country, so prefer the
 * company's own currency when Xendit supports it. `null` means the base implementation applies.
 */
export function getValidationCurrencyName(input: {
  readonly code: string;
  readonly companyCurrencyName: string;
}): string | null {
  if (
    input.code === XENDIT_PROVIDER_CODE &&
    SUPPORTED_CURRENCIES.includes(input.companyCurrencyName)
  ) {
    return input.companyCurrencyName;
  }
  return null;
}

/** _build_request_url (93-98): join the endpoint to the Xendit API root. */
export function buildRequestUrl(endpoint: string): string {
  return urlJoin(XENDIT_API_BASE_URL, endpoint);
}

/** _build_request_headers (99-109): the `api-version` header, when the endpoint needs one. */
export function buildRequestHeaders(apiVersion?: string | null): Record<string, string> {
  return apiVersion ? { 'api-version': apiVersion } : {};
}

/** _build_request_auth (110-115): the secret key is the username, the password is empty. */
export function buildRequestAuth(secretKey: string): readonly [string, string] {
  return [secretKey, ''];
}

/**
 * _parse_response_error (116-120): the `message` of the parsed error response, if any. The HTTP
 * call and JSON parsing are the caller's.
 */
export function parseResponseError(responseBody: unknown): string | undefined {
  if (typeof responseBody !== 'object' || responseBody === null || !('message' in responseBody)) {
    return undefined;
  }
  const message = (responseBody as { message?: unknown }).message;
  return typeof message === 'string' ? message : undefined;
}
