// Pure port of the payment.provider pieces of payment_nuvei.
// Source: odoo-old/addons/payment_nuvei/models/payment_provider.py:13-77
// (pinned 67611077d3ee). The model, fields, views and `ensure_one` stay with
// the caller; these functions take and return plain values.

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  LIVE_API_URL,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
} from './constants';

/**
 * `code = fields.Selection(selection_add=[...])` (payment_provider.py:16):
 * the selection entry and what Odoo does to existing rows on removal.
 */
export const PROVIDER_CODE_SELECTION = {
  value: 'nuvei',
  label: 'Nuvei',
  ondelete: 'set default',
} as const;

/** One credential field declared on `payment.provider` (payment_provider.py:17-35). */
export interface ProviderCredentialField {
  readonly name: string;
  readonly string: string;
  readonly help?: string;
  /** `required_if_provider` is a conditional ORM requirement, kept as data. */
  readonly requiredIfProvider: 'nuvei';
  readonly copy: false;
  readonly groups?: string;
}

/**
 * The three credential fields (payment_provider.py:17-35). The view-level
 * `invisible`/`required="is_live"`/`widget="password"` attributes are view
 * behavior and stay out of the port.
 */
export const PROVIDER_CREDENTIAL_FIELDS: readonly ProviderCredentialField[] = [
  {
    name: 'nuvei_merchant_identifier',
    string: 'Nuvei Merchant Identifier',
    help: 'The code of the merchant account to use with this provider.',
    requiredIfProvider: 'nuvei',
    copy: false,
  },
  {
    name: 'nuvei_site_identifier',
    string: 'Nuvei Site Identifier',
    help: 'The site identifier code associated with the merchant account.',
    requiredIfProvider: 'nuvei',
    copy: false,
  },
  {
    name: 'nuvei_secret_key',
    string: 'Nuvei Secret Key',
    requiredIfProvider: 'nuvei',
    copy: false,
    groups: 'base.group_system',
  },
];

/**
 * `_get_supported_currencies` (payment_provider.py:38-46): on Nuvei, keep only
 * the currencies Nuvei accepts; otherwise the base provider list is unchanged.
 */
export function filterSupportedCurrencies(
  providerCode: string,
  currencyNames: readonly string[],
): string[] {
  if (providerCode !== 'nuvei') return [...currencyNames];
  return currencyNames.filter((name) => SUPPORTED_CURRENCIES.includes(name));
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:49-55): Nuvei enables
 * only `card` on setup; other providers keep the caller's fallback set.
 */
export function getDefaultPaymentMethodCodes(
  providerCode: string,
  fallbackCodes: ReadonlySet<string> = new Set(),
): ReadonlySet<string> {
  return providerCode === 'nuvei' ? DEFAULT_PAYMENT_METHOD_CODES : fallbackCodes;
}

/** `_nuvei_get_api_url` (payment_provider.py:58-61): live or sandbox endpoint. */
export function getApiUrl(isLive: boolean): string {
  return isLive ? LIVE_API_URL : TEST_API_URL;
}
