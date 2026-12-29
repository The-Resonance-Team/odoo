// Provider decisions of Odoo 20 payment_aps (models/payment_provider.py).

import { API_URL_LIVE, API_URL_TEST, DEFAULT_PAYMENT_METHOD_CODES, PROVIDER_CODE } from './const';

/** `_aps_get_api_url` (payment_provider.py:56-61). */
export function apiUrl(isLive: boolean): string {
  return isLive ? API_URL_LIVE : API_URL_TEST;
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:47-52): the APS set
 * for the APS provider; null for another provider, whose caller keeps Odoo's
 * `super()` result.
 */
export function defaultPaymentMethodCodes(providerCode: string): ReadonlySet<string> | null {
  return providerCode === PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : null;
}
