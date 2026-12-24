// Public entry point: pure ports of Odoo 20 payment_buckaroo.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/payment_buckaroo.md maps every method to ported, gap or out of scope.

export type { BuckarooStatus } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  LIVE_API_URL,
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_NAME,
  RETURN_URL,
  STATUS_CODES_MAPPING,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
  WEBHOOK_URL,
} from './lib/const';

export type { SignatureCheck } from './lib/controller';
export { checkSignature, normalizeDataKeys } from './lib/controller';

export { getApiUrl, getDefaultPaymentMethodCodes, getSupportedCurrencies } from './lib/provider';

export { generateDigitalSign } from './lib/signing';

export type {
  AmountData,
  ApplyUpdatesPlan,
  BuckarooTransactionState,
  RenderingValues,
  RenderingValuesInput,
} from './lib/transaction';
export {
  MISSING_TRANSACTION_KEYS_MESSAGE,
  cultureFromLang,
  extractAmountData,
  extractReference,
  getSpecificRenderingValues,
  getStatusCode,
  getStatusErrorMessage,
  getTransactionState,
  planApplyUpdates,
  resolvePaymentMethodCode,
} from './lib/transaction';
