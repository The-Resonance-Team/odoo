import { DEFAULT_PAYMENT_METHOD_CODES, PROVIDER_CODE, SUPPORTED_CURRENCIES } from './const';
import { joinUrl } from './url';

/** The base URL every Flutterwave API endpoint is joined to. */
export const FLUTTERWAVE_API_BASE_URL = 'https://api.flutterwave.com/v3/';

export interface CurrencyLike {
  readonly name: string;
}

export interface ProviderCodeLike {
  readonly code: string;
}

// _get_supported_currencies (payment_provider.py:46-53)
export function filterSupportedCurrencies<T extends CurrencyLike>(
  providerCode: string,
  currencies: readonly T[],
): T[] {
  if (providerCode !== PROVIDER_CODE) return [...currencies];
  const supported = new Set(SUPPORTED_CURRENCIES);
  return currencies.filter((currency) => supported.has(currency.name));
}

// _get_default_payment_method_codes (payment_provider.py:57-62)
export function defaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> {
  return providerCode === PROVIDER_CODE ? new Set(DEFAULT_PAYMENT_METHOD_CODES) : new Set();
}

export interface FeatureSupportUpdates {
  readonly supportTokenization?: true;
}

// _compute_feature_support_fields (payment_provider.py:41-44)
export function featureSupportUpdates(providerCode: string): FeatureSupportUpdates {
  return providerCode === PROVIDER_CODE ? { supportTokenization: true } : {};
}

export type ReportReason = 'validation_not_supported';

export interface RejectedProvider<T extends ProviderCodeLike> {
  readonly provider: T;
  readonly available: false;
  readonly reason: ReportReason;
}

export interface ValidationProviderFilter<T extends ProviderCodeLike> {
  readonly providers: T[];
  readonly rejected: RejectedProvider<T>[];
}

// _find_available_providers (payment_provider.py:67-84). The rejected providers
// are the ones Odoo adds to the availability report with available=False.
export function filterValidationProviders<T extends ProviderCodeLike>(
  providers: readonly T[],
  isValidation: boolean,
): ValidationProviderFilter<T> {
  if (!isValidation) return { providers: [...providers], rejected: [] };
  const kept: T[] = [];
  const rejected: RejectedProvider<T>[] = [];
  for (const provider of providers) {
    if (provider.code === PROVIDER_CODE) {
      rejected.push({ provider, available: false, reason: 'validation_not_supported' });
    } else {
      kept.push(provider);
    }
  }
  return { providers: kept, rejected };
}

// _build_request_url (payment_provider.py:87-91)
export function buildRequestUrl(endpoint: string): string {
  return joinUrl(FLUTTERWAVE_API_BASE_URL, endpoint);
}

// _build_request_headers (payment_provider.py:93-97)
export function buildRequestHeaders(secretKey: string): Record<string, string> {
  return { Authorization: `Bearer ${secretKey}` };
}

export interface ResponsePayload {
  readonly message?: string;
  readonly data?: unknown;
  readonly [key: string]: unknown;
}

// _parse_response_error (payment_provider.py:99-103)
export function parseResponseError(payload: ResponsePayload): string {
  return payload.message ?? '';
}

// _parse_response_content (payment_provider.py:105-109)
export function parseResponseContent(payload: ResponsePayload): unknown {
  if (!('data' in payload)) throw new Error("KeyError: 'data'");
  return payload.data;
}
