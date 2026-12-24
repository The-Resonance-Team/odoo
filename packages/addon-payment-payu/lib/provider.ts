// Pure ports of the payment_payu payment.provider extensions.
// Source: payment_payu/models/payment_provider.py (pinned 67611077d3ee):
//   _check_payu_credentials_are_set_if_live :26-38
//   _get_supported_currencies               :42-49
//   _get_default_payment_method_codes       :53-58
//   _get_reset_values                      :93-98
//   _build_request_url                     :120-142
//   _build_request_headers                 :144-150
//   _parse_response_error                  :152-156
// The provider recordset dispatch (`if self.code != "payu": super()`) and the
// raises stay with the caller.
import {
  PAYU_CREDENTIAL_FIELDS,
  PAYU_DEFAULT_PAYMENT_METHOD_CODES,
  PAYU_OAUTH_URL,
  PAYU_PARTNER_API_URL,
  PAYU_PAYMENT_API_LIVE_URL,
  PAYU_PAYMENT_API_TEST_URL,
  PAYU_SUPPORTED_CURRENCIES,
  type PayuCredentialField,
} from './constants';
import { joinUrl } from './urls';

/** `_get_supported_currencies` (payment_provider.py:42-49): keep INR. */
export function filterPayuSupportedCurrencies(currencyNames: readonly string[]): string[] {
  return currencyNames.filter((name) =>
    (PAYU_SUPPORTED_CURRENCIES as readonly string[]).includes(name),
  );
}

/** `_get_default_payment_method_codes` (payment_provider.py:53-58). */
export function payuDefaultPaymentMethodCodes(): ReadonlySet<string> {
  return new Set(PAYU_DEFAULT_PAYMENT_METHOD_CODES);
}

export interface PayuCredentials {
  readonly isLive: boolean;
  readonly keyId?: string | null;
  readonly merchantSalt?: string | null;
}

/**
 * `_check_payu_credentials_are_set_if_live` (payment_provider.py:26-38) as a
 * list of missing fields: empty when the provider is not live or both
 * credentials are set. Odoo raises a ValidationError when either is falsy.
 */
export function missingPayuCredentials(credentials: PayuCredentials): PayuCredentialField[] {
  if (!credentials.isLive) {
    return [];
  }
  const missing: PayuCredentialField[] = [];
  if (!credentials.keyId) {
    missing.push(PAYU_CREDENTIAL_FIELDS[0]);
  }
  if (!credentials.merchantSalt) {
    missing.push(PAYU_CREDENTIAL_FIELDS[1]);
  }
  return missing;
}

/** `_get_reset_values` (payment_provider.py:93-98): both credentials cleared. */
export function payuResetValues(): {
  readonly payu_key_id: null;
  readonly payu_merchant_salt: null;
} {
  return { payu_key_id: null, payu_merchant_salt: null };
}

export interface PayuRequestUrlOptions {
  readonly isProxyRequest?: boolean;
  readonly payuAccessToken?: string | null;
  readonly isLive?: boolean;
}

/**
 * `_build_request_url` (payment_provider.py:120-142), in Odoo's precedence:
 * proxy requests go to the OAuth proxy, token requests to the partner API,
 * everything else to the live or test payment API.
 */
export function buildPayuRequestUrl(endpoint: string, options: PayuRequestUrlOptions = {}): string {
  if (options.isProxyRequest) {
    return joinUrl(PAYU_OAUTH_URL, endpoint);
  }
  if (options.payuAccessToken) {
    return joinUrl(PAYU_PARTNER_API_URL, endpoint);
  }
  const baseUrl = options.isLive ? PAYU_PAYMENT_API_LIVE_URL : PAYU_PAYMENT_API_TEST_URL;
  return joinUrl(baseUrl, endpoint);
}

/** `_build_request_headers` (payment_provider.py:144-150). */
export function buildPayuRequestHeaders(payuAccessToken: string): {
  readonly Authorization: string;
} {
  return { Authorization: `Bearer ${payuAccessToken}` };
}

/**
 * `_parse_response_error` (payment_provider.py:152-156): the JSON
 * `error_description`, or null when absent. Odoo returns the raw value; this
 * port stringifies non-null values.
 */
export function parsePayuErrorResponse(
  responseJson: Readonly<Record<string, unknown>>,
): string | null {
  const description = responseJson.error_description;
  return description === undefined || description === null ? null : String(description);
}
