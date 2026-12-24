// Public entry point: pure ports of Odoo 20 payment_asiapay behavior
// (provider selections, URLs and signature, currency constraint, reference
// prefix, rendering values, payment data extraction and state decisions).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/payment_asiapay.md maps every method to ported, gap or out of
// scope.

export {
  API_URLS,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  LANGUAGE_CODES_MAPPING,
  PAYMENT_METHODS_MAPPING,
  SIGNATURE_KEYS,
  SUCCESS_CODE_MAPPING,
} from './lib/const';

export type { SecureHashFunction, SignatureInput, CurrencyConstraint } from './lib/provider';
export {
  ASIAPAY_BRAND_SELECTION,
  ASIAPAY_PROVIDER_CODE,
  ASIAPAY_PROVIDER_DEFAULTS,
  ASIAPAY_REQUIRED_FIELDS,
  SECURE_HASH_FUNCTION_SELECTION,
  calculateSignature,
  getApiUrl,
  getCurrencyCode,
  getDefaultPaymentMethodCodes,
  getGenericPaymentMethodCode,
  isProviderAvailableForCurrency,
  validateAvailableCurrencies,
} from './lib/provider';

export type { SignatureVerification } from './lib/payment-utils';
export { getLanguageCode, singularizeReferencePrefix, verifySignature } from './lib/payment-utils';

export type {
  AmountData,
  AsiapayPaymentData,
  AsiapayReferencePrefixInput,
  PaymentDataUpdates,
  RenderingValues,
  RenderingValuesInput,
} from './lib/transaction';
export {
  ASIAPAY_REFERENCE_MAX_LENGTH,
  ASIAPAY_RETURN_URL,
  ASIAPAY_WEBHOOK_URL,
  applyPaymentDataUpdates,
  computeAsiapayReferencePrefix,
  extractAmountData,
  extractReference,
  getRenderingValues,
} from './lib/transaction';
