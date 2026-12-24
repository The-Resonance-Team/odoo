// Pure ports of payment_redsys's payment.provider extensions
// (models/payment_provider.py:27-70,94-100) and its provider data records.
// Records, the is_live flag, HTTP responses and the super() chain stay with the
// caller.

import { DEFAULT_PAYMENT_METHOD_CODES } from './const';
import { decodeMerchantParameters } from './encoding';
import { joinUrl } from './url';

export const REDSYS_PROVIDER_CODE = 'redsys';

/** `code` selection_add (payment_provider.py:27-29). */
export const PROVIDER_SELECTION_ADD: Readonly<Record<string, string>> = Object.freeze({
  redsys: 'Redsys',
});

export interface ProviderFieldSpec {
  readonly name: string;
  readonly label: string;
  readonly requiredIfProvider: string;
  readonly copy: boolean;
  readonly groups?: string;
}

/** The credential fields (payment_provider.py:30-41). */
export const PROVIDER_FIELDS: readonly ProviderFieldSpec[] = [
  {
    name: 'redsys_merchant_code',
    label: 'Redsys Merchant Code',
    requiredIfProvider: 'redsys',
    copy: false,
  },
  {
    name: 'redsys_merchant_terminal',
    label: 'Redsys Merchant Terminal',
    requiredIfProvider: 'redsys',
    copy: false,
  },
  {
    name: 'redsys_secret_key',
    label: 'Redsys Secret Key',
    requiredIfProvider: 'redsys',
    copy: false,
    groups: 'base.group_system',
  },
];

/** `_compute_feature_support_fields` (payment_provider.py:45-48). */
export const FEATURE_SUPPORT: Readonly<Record<string, boolean>> = Object.freeze({
  supportTokenization: true,
});

export const LIVE_BASE_URL = 'https://sis.redsys.es/sis';
export const TEST_BASE_URL = 'https://sis-t.redsys.es:25443/sis';

/** `_build_request_url` (payment_provider.py:61-70). */
export function buildRequestUrl(endpoint: string, isLive: boolean): string {
  return joinUrl(isLive ? LIVE_BASE_URL : TEST_BASE_URL, endpoint);
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:52-57): the Redsys
 * defaults, or null when the caller should delegate to `super()`.
 */
export function defaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  return providerCode === REDSYS_PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

/** `_parse_response_content` (payment_provider.py:94-100). */
export function parseRedsysResponse(
  responseJson: Record<string, unknown>,
): Record<string, unknown> {
  const merchantParameters = responseJson.Ds_MerchantParameters;
  if (typeof merchantParameters !== 'string') {
    throw new TypeError('Ds_MerchantParameters is missing from the response.');
  }
  return decodeMerchantParameters(merchantParameters);
}
