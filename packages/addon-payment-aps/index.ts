// Public entry point: pure ports of Odoo 20 payment_aps (Amazon Payment
// Services). Implementation lives in lib/ and is private
// (packages/README.md). ORM fields and recordsets, controllers, views, assets,
// translations and data files are not ported; docs/diff/payment_aps.md maps
// every method to ported, gap or out of scope.

export {
  API_URL_LIVE,
  API_URL_TEST,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_SELECTION,
  RETURN_URL_PATH,
  WEBHOOK_URL_PATH,
} from './lib/const';

export type { SignatureCheck, SignatureData, SignatureKeys } from './lib/signature';
export { calculateSignature, checkSignature, signatureKey } from './lib/signature';

export { apiUrl, defaultPaymentMethodCodes } from './lib/provider';

export { singularizeReferencePrefix } from './lib/reference';

export { toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/money';

export type {
  AmountData,
  ApplyUpdatesPlan,
  PaymentData,
  RedirectCurrency,
  RedirectInput,
  RedirectUrlParams,
  RedirectValues,
  TransactionStatus,
} from './lib/transaction';
export {
  MISSING_STATUS_MESSAGE,
  applyUpdatesPlan,
  buildRedirectParams,
  extractAmountData,
  extractReference,
  invalidStatusMessage,
  languageCode,
  paymentMethodCode,
  referencePrefix,
  transactionStatus,
} from './lib/transaction';
