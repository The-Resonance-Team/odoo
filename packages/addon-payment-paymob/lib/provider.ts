// Pure port of payment_paymob/payment_provider.py provider and request
// decisions (gateway synchronization lives in gateways.ts).
//
// Source: odoo-old/addons/payment_paymob/models/payment_provider.py (Odoo 20 @
// 67611077d3ee). Recordsets, API calls, fields and translations stay in the
// caller: these functions take plain values and return the decision Odoo
// would take (a value or a message).

import { API_MAPPING, CURRENCY_MAPPING, DEFAULT_PAYMENT_METHOD_CODES } from './const';

/** Options of the Authorization header decision (:236-246). */
export interface RequestHeaderOptions {
  readonly isRefreshTokenRequest?: boolean;
  readonly isClientRequest?: boolean;
  readonly secretKey?: string | null;
  readonly accessToken?: string | null;
}

/**
 * `_inverse_paymob_account_country_id` (:73-84), lookup part: the currency
 * code of a country, or null when the country has no Paymob currency. The
 * `res.currency` search and the `Command.set` write stay in the caller.
 */
export function currencyCodeForCountry(countryCode: string | null | undefined): string | null {
  if (!countryCode) return null;
  return (CURRENCY_MAPPING as Readonly<Record<string, string>>)[countryCode] ?? null;
}

/**
 * `_check_available_country_currency_ids` (:56-70): the first constraint
 * message Odoo would raise, or null. The caller raises the ValidationError.
 */
export function checkAvailableCountryCurrencyIds(currencyNames: readonly string[]): string | null {
  if (currencyNames.length > 1) {
    return 'Only one currency can be selected per Paymob account.';
  }
  const [name] = currencyNames;
  if (name && !Object.values(CURRENCY_MAPPING).some((currency) => currency === name)) {
    return 'Only currencies supported by Paymob can be selected.';
  }
  return null;
}

/**
 * `_get_default_payment_method_codes` (:87-93): the Paymob set, or null
 * when the provider is another one and Odoo would call `super()`.
 */
export function getDefaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  return providerCode === 'paymob' ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

/**
 * `_build_request_url` (:215-218): the Paymob URL, or null when the provider
 * is another one and Odoo would call `super()`.
 */
export function buildRequestUrl(
  providerCode: string,
  endpoint: string,
  paymobApiUrl: string,
): string | null {
  if (providerCode !== 'paymob') return null;
  return `${paymobApiUrl}${endpoint}`;
}

/**
 * `_paymob_get_api_url` (:221-233): the country-specific base URL. A missing
 * country raises Odoo's ValidationError message; an unknown country is the
 * Python KeyError, made descriptive.
 */
export function getPaymobApiUrl(countryCode: string | null | undefined): string {
  if (!countryCode) {
    throw new Error('The account country is not set.');
  }
  const prefix = (API_MAPPING as Readonly<Record<string, string>>)[countryCode];
  if (prefix === undefined) {
    throw new Error(`Unsupported Paymob country code: ${countryCode}`);
  }
  return `https://${prefix}.paymob.com`;
}

/**
 * `_build_request_headers` (:236-246): the Authorization header. The caller
 * fetches the access token (a request) and passes it in.
 */
export function buildRequestHeaders(options: RequestHeaderOptions): {
  Authorization: string;
} {
  let auth = '';
  if (!options.isRefreshTokenRequest && options.isClientRequest) {
    auth = options.secretKey ?? '';
  } else if (!options.isRefreshTokenRequest) {
    auth = options.accessToken ?? '';
  }
  return { Authorization: `Bearer ${auth}` };
}

/**
 * `_paymob_fetch_access_token` (:249-266), response part: the token, or
 * Odoo's ValidationError message when the response carries none.
 */
export function readAccessToken(responseContent: { readonly token?: string | null }): string {
  const accessToken = responseContent.token;
  if (!accessToken) {
    throw new Error('Could not generate a new access token.');
  }
  return accessToken;
}

/**
 * `_parse_response_error` (:269-281): when Paymob reports blank fields,
 * name the missing billing fields; otherwise keep the raw response text.
 */
export function parseResponseError(responseText: string): string {
  if (responseText.includes('This field may not be blank')) {
    const parsed = JSON.parse(responseText) as {
      billing_data?: Readonly<Record<string, unknown>>;
    };
    const missingFields = Object.keys(parsed.billing_data ?? {}).join(', ');
    return `The following fields must be filled: ${missingFields}`;
  }
  return responseText;
}
