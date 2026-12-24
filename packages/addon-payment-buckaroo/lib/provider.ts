// Pure ports of the payment_buckaroo payment.provider decisions
// (models/payment_provider.py, pinned Odoo 20 commit 67611077d3ee).

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  LIVE_API_URL,
  PROVIDER_CODE,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
} from './const';

/**
 * Port of `_get_supported_currencies` (payment_provider.py:33-40).
 * Returns null for another provider, meaning "keep the super() result".
 */
export function getSupportedCurrencies(
  providerCode: string,
  currencyNames: readonly string[],
): string[] | null {
  if (providerCode !== PROVIDER_CODE) {
    return null;
  }
  return currencyNames.filter((name) => SUPPORTED_CURRENCIES.includes(name));
}

/**
 * Port of `_get_default_payment_method_codes` (payment_provider.py:44-49).
 * Returns null for another provider, meaning "keep the super() result".
 */
export function getDefaultPaymentMethodCodes(providerCode: string): readonly string[] | null {
  if (providerCode !== PROVIDER_CODE) {
    return null;
  }
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/** Port of `_buckaroo_get_api_url` (payment_provider.py:53-64). */
export function getApiUrl(isLive: boolean): string {
  return isLive ? LIVE_API_URL : TEST_API_URL;
}
