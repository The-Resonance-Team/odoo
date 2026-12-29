// Pure port of payment_asiapay provider behavior.
//
// Source: odoo-old/addons/payment_asiapay/models/payment_provider.py (Odoo 20
// @ 67611077d3ee). Recordsets, ORM fields and the translated ValidationError
// stay in the caller: these functions decide selections, defaults, URLs,
// signatures and the currency constraint.

import { createHash } from 'node:crypto';

import {
  API_URLS,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  SIGNATURE_KEYS,
} from './const';
import { pythonString } from './python';

/** The provider code added to the `code` selection (`:9-11`). */
export const ASIAPAY_PROVIDER_CODE = 'asiapay';

export type AsiapayBrand = 'paydollar' | 'pesopay' | 'siampay' | 'bimopay';
export type SecureHashFunction = 'sha1' | 'sha256' | 'sha512';

/** `asiapay_brand` selection (`:12-25`). */
export const ASIAPAY_BRAND_SELECTION = Object.freeze([
  ['paydollar', 'PayDollar'],
  ['pesopay', 'PesoPay'],
  ['siampay', 'SiamPay'],
  ['bimopay', 'BimoPay'],
] as const);

/** `asiapay_secure_hash_function` selection (`:38-47`). */
export const SECURE_HASH_FUNCTION_SELECTION = Object.freeze([
  ['sha1', 'SHA1'],
  ['sha256', 'SHA256'],
  ['sha512', 'SHA512'],
] as const);

/** Field defaults: brand paydollar, hash function sha1 (`:21,46`). */
export const ASIAPAY_PROVIDER_DEFAULTS: Readonly<{
  asiapay_brand: AsiapayBrand;
  asiapay_secure_hash_function: SecureHashFunction;
}> = Object.freeze({
  asiapay_brand: 'paydollar',
  asiapay_secure_hash_function: 'sha1',
});

/** Fields marked `required_if_provider="asiapay"` (`:12-47`). */
export const ASIAPAY_REQUIRED_FIELDS = Object.freeze([
  'asiapay_brand',
  'asiapay_merchant_id',
  'asiapay_secure_hash_secret',
  'asiapay_secure_hash_function',
] as const);

/**
 * `_asiapay_get_api_url` (`:76-88`): the production URL when the provider is
 * live, else the test URL; an unknown brand falls back to paydollar, and the
 * test environment has no bimopay entry so it falls back too.
 */
export function getApiUrl(brand: string, isLive: boolean): string {
  const apiUrls = API_URLS[isLive ? 'production' : 'test'];
  const url = (apiUrls as Readonly<Record<string, string | undefined>>)[brand];
  return url ?? (apiUrls.paydollar as string);
}

export interface SignatureInput {
  /** The data to sign; every SIGNATURE_KEYS entry must be present. */
  readonly data: Readonly<Record<string, unknown>>;
  /** Incoming (AsiaPay to Odoo) or outgoing (Odoo to AsiaPay) keys. */
  readonly incoming?: boolean;
  readonly secret: string;
  readonly hashFunction: SecureHashFunction;
}

/**
 * `_asiapay_calculate_signature` (`:90-106`): join the values of the
 * incoming or outgoing signature keys and the secret with '|', then hash
 * them. Odoo raises KeyError for a missing key; this throws instead.
 */
export function calculateSignature({
  data,
  incoming = false,
  secret,
  hashFunction,
}: SignatureInput): string {
  const keys = SIGNATURE_KEYS[incoming ? 'incoming' : 'outgoing'];
  const values = keys.map((key) => {
    if (data[key] === undefined) {
      throw new Error(`missing signature key: ${key}`);
    }
    return pythonString(data[key]);
  });
  const signingString = [...values, secret].join('|');
  return createHash(hashFunction).update(signingString, 'utf8').digest('hex');
}

export type CurrencyConstraint =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'multiple-currencies'; readonly message: string }
  | {
      readonly ok: false;
      readonly reason: 'unsupported-currencies';
      readonly currencies: readonly string[];
      readonly message: string;
    };

/**
 * `_limit_available_currency_ids` (`:52-70`): at most one currency, and it
 * must be in CURRENCY_MAPPING. The multiple-currency error wins, as in Odoo.
 * Returns the English message; the caller translates and raises.
 */
export function validateAvailableCurrencies(currencyNames: readonly string[]): CurrencyConstraint {
  if (currencyNames.length > 1) {
    return {
      ok: false,
      reason: 'multiple-currencies',
      message: 'Only one currency can be selected by AsiaPay account.',
    };
  }
  const unsupported = currencyNames.filter((name) => !(name in CURRENCY_MAPPING));
  if (unsupported.length > 0) {
    return {
      ok: false,
      reason: 'unsupported-currencies',
      currencies: unsupported,
      message: `AsiaPay does not support the following currencies: ${unsupported.join(', ')}.`,
    };
  }
  return { ok: true };
}

/**
 * The currency part of `_find_available_providers`
 * (payment/models/payment_provider.py:728-741): an empty provider currency
 * list allows all currencies, otherwise the payment currency must be listed.
 */
export function isProviderAvailableForCurrency(
  availableCurrencyNames: readonly string[],
  currencyName: string,
): boolean {
  return availableCurrencyNames.length === 0 || availableCurrencyNames.includes(currencyName);
}

/**
 * `_get_default_payment_method_codes` (`:72-79`): the default codes for
 * AsiaPay, or null meaning the payment base implementation's result, which is
 * not ported here.
 */
export function getDefaultPaymentMethodCodes(providerCode: string): readonly string[] | null {
  return providerCode === ASIAPAY_PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

/**
 * `CURRENCY_MAPPING[currency.name]` (payment_transaction.py:91): Odoo raises
 * KeyError for an unsupported currency.
 */
export function getCurrencyCode(currencyName: string): string {
  const code = CURRENCY_MAPPING[currencyName];
  if (code === undefined) {
    throw new Error(`unsupported AsiaPay currency: ${currencyName}`);
  }
  return code;
}

/**
 * The code-mapping half of `_get_pm_from_code`
 * (payment/models/payment_provider.py:1256-1273): the reverse of
 * PAYMENT_METHODS_MAPPING, unknown codes kept as-is. Enumerating in order and
 * keeping the last match reproduces Python's dict comprehension for the
 * duplicated AsiaPay codes (PayMaya, ZIPPAY, TMB).
 */
export function getGenericPaymentMethodCode(providerSpecificCode: string): string {
  let genericCode = providerSpecificCode;
  for (const [generic, specific] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    if (specific === providerSpecificCode) {
      genericCode = generic;
    }
  }
  return genericCode;
}
