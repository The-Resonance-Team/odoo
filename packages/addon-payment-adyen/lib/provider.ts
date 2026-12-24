// Pure port of the `payment.provider` Adyen behavior.
// Source: odoo-old/addons/payment_adyen/models/payment_provider.py:53-181.
// Fields, create/write and the ORM stay with the caller; these functions take
// and return plain values.

import {
  API_ENDPOINT_VERSIONS,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  type AdyenEndpoint,
} from './constants';
import { type AdyenCurrency, type AdyenFormattedAmount, getAdyenFormattedAmount } from './currency';
import { joinUrl } from './url';

/** `_adyen_extract_prefix_from_api_url` (:71-81): keep the `word-word` host prefix. */
export function extractApiUrlPrefix(apiUrlPrefix: string): string {
  return apiUrlPrefix.replace(/(?:https:\/\/)?(\w+-\w+).*/, '$1');
}

/** The create/write values update (:53-61); returns a new object, never mutates. */
export function normalizeProviderValues<T extends { adyen_api_url_prefix?: string | null }>(
  values: T,
): T {
  if (!values.adyen_api_url_prefix) return values;
  return { ...values, adyen_api_url_prefix: extractApiUrlPrefix(values.adyen_api_url_prefix) };
}

/** `_get_default_payment_method_codes` (:63-68).
 *
 * `null` means "not Adyen": the caller keeps payment's own default.
 */
export function getDefaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  return providerCode === 'adyen' ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

/** `_compute_feature_support_fields` (:84-93) for an Adyen provider. */
export interface AdyenFeatureSupport {
  readonly supportManualCapture: 'partial';
  readonly supportRefund: 'partial';
  readonly supportTokenization: true;
}

export const ADYEN_FEATURE_SUPPORT: AdyenFeatureSupport = {
  supportManualCapture: 'partial',
  supportRefund: 'partial',
  supportTokenization: true,
};

export interface InlineFormValuesInput {
  readonly clientKey: string;
  readonly paymentMethodCode: string;
  readonly amount?: number | null;
  readonly currency?: AdyenCurrency | null;
}

/** `_adyen_get_inline_form_values` (:95-113); JSON serialization is the caller's. */
export interface InlineFormValues {
  readonly client_key: string;
  readonly adyen_pm_code: string;
  readonly formatted_amount: AdyenFormattedAmount;
}

export function getInlineFormValues(input: InlineFormValuesInput): InlineFormValues {
  return {
    client_key: input.clientKey,
    adyen_pm_code: PAYMENT_METHODS_MAPPING[input.paymentMethodCode] ?? input.paymentMethodCode,
    formatted_amount: getAdyenFormattedAmount(input.amount, input.currency),
  };
}

/** `_adyen_compute_shopper_reference` (:135-147). */
export function computeShopperReference(partnerId: number | bigint): string {
  return `ODOO_PARTNER_${partnerId}`;
}

/** The partner country fallback shared by the controller and transactions. */
export function partnerCountryCode(
  partnerCountry?: string | null,
  companyCountry?: string | null,
): string {
  return partnerCountry || companyCountry || 'NL';
}

export interface RequestUrlInput {
  readonly endpoint: AdyenEndpoint;
  readonly endpointParam?: string | number | null;
  readonly isLive: boolean;
  readonly apiUrlPrefix?: string | null;
}

/** `_build_request_url` (:149-163): `<_base>/V<_version>/<_endpoint>`. */
export function buildRequestUrl(input: RequestUrlInput): string {
  const version = API_ENDPOINT_VERSIONS[input.endpoint];
  const endpoint = input.endpointParam
    ? input.endpoint.replace('{}', String(input.endpointParam))
    : input.endpoint;
  const domain = input.isLive
    ? `${input.apiUrlPrefix}-checkout-live.adyenpayments.com`
    : 'checkout-test.adyen.com';
  return joinUrl(`https://${domain}`, `checkout/V${version}/${endpoint}`);
}

export interface RequestHeadersInput {
  readonly method: string;
  readonly apiKey: string;
  readonly idempotencyKey?: string | null;
}

/** `_build_request_headers` (:165-175). */
export function buildRequestHeaders(input: RequestHeadersInput): Record<string, string> {
  const headers: Record<string, string> = { 'X-API-Key': input.apiKey };
  if (input.method === 'POST' && input.idempotencyKey) {
    headers['idempotency-key'] = input.idempotencyKey;
  }
  return headers;
}

/** `_parse_response_error` (:177-181) given the already-decoded response body. */
export function parseResponseError(responseJson: { message?: string | null }): string {
  return responseJson.message ?? '';
}

/** `payment_capture_wizard._compute_has_adyen_tx`
 * (wizards/payment_capture_wizard.py:11-15): any transaction is Adyen's.
 */
export function hasAdyenTransaction(providerCodes: readonly string[]): boolean {
  return providerCodes.includes('adyen');
}
