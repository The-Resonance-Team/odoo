// Public entry point: pure ports of Odoo 20 payment_mollie (Mollie payment
// provider constants, provider request helpers, payment payload and payment
// data decisions, and the controller's pure decisions). Implementation lives
// in lib/ and is private (packages/README.md). docs/diff/payment_mollie.md
// maps every Odoo method to ported, gap or out of scope.

export {
  DEFAULT_PAYMENT_METHOD_CODES,
  MOLLIE_API_BASE_URL,
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  RETURN_URL,
  SUPPORTED_CURRENCIES,
  SUPPORTED_LOCALES,
  WEBHOOK_URL,
} from './lib/constants';

export { buildRedirectUrl, buildRequestUrl, buildWebhookUrl, joinUrl } from './lib/urls';

export {
  filterSupportedCurrencies,
  getDefaultPaymentMethodCodes,
  parseResponseError,
  supportsTokenization,
} from './lib/provider';
export type { RequestHeaderInput } from './lib/provider';
export { buildRequestHeaders } from './lib/provider';

export {
  extractUrlParams,
  formatAmountValue,
  formatPartnerAddress,
  splitPartnerName,
} from './lib/payment-utils';

export {
  prepareBillingAddressPayload,
  prepareCustomerPayload,
  preparePaymentRequestPayload,
  resolveLocale,
} from './lib/payload';
export type {
  AmountPayload,
  BillingAddressPayload,
  BillingPartner,
  CustomerPayload,
  PaymentCurrency,
  PaymentLine,
  PaymentRequestInput,
  PaymentRequestPayload,
  PaymentSequence,
} from './lib/payload';

export {
  extractAmountData,
  extractReference,
  extractTokenValues,
  getRenderingValues,
  getTransactionStatusUpdate,
  resolvePaymentMethodCode,
} from './lib/payment-data';
export type {
  AmountData,
  ExtractedTokenValues,
  MolliePaymentData,
  RenderingValues,
  TokenValues,
  TransactionState,
  TransactionStatusUpdate,
} from './lib/payment-data';

export { getWebhookResult, planPaymentVerification } from './lib/controller';
export type { PaymentVerificationPlan, WebhookResult } from './lib/controller';
