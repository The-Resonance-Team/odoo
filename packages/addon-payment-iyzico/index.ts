// Public entry point: pure ports of Odoo 20 payment_iyzico behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// Iyzico API client, HTTP controllers, ORM models, views and translations are
// not ported; docs/diff/payment_iyzico.md maps every method to ported, gap or
// out of scope.

export type { CredentialField, PaymentMethodDefinition, PaymentStatusMapping } from './lib/const';
export {
  CREDENTIAL_FIELDS,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHOD_DEFINITIONS,
  PAYMENT_RETURN_ROUTE,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_NAME,
  REDIRECT_FORM_VIEW,
  SUPPORTED_CURRENCIES,
  WEBHOOK_ROUTE,
} from './lib/const';

export { paymentLocale } from './lib/locale';

export type { IyzicoRequestHeaders, RequestHeadersInput, SignatureInput } from './lib/signature';
export {
  buildRequestHeaders,
  buildRequestUrl,
  calculateSignature,
  generateRandomKey,
  RANDOM_KEY_ALPHABET,
} from './lib/signature';

export type { PaymentResponse, ResponseContentResult } from './lib/provider';
export {
  defaultPaymentMethodCodes,
  filterSupportedCurrencies,
  parseResponseContent,
  parseResponseError,
} from './lib/provider';

export type { CfInitializeInput, PartnerSnapshot, PaymentData } from './lib/transaction';
export { splitPartnerName } from './lib/transaction';

export type { NotificationPlan, PaymentDetailPayload } from './lib/notification';
export {
  isBasketReferenceVerified,
  paymentDetailLocale,
  paymentDetailPayload,
  planRedirectNotification,
  planWebhookNotification,
} from './lib/notification';

export {
  buildRenderingValues,
  extractAmountData,
  paymentStatusOutcome,
  planApplyUpdates,
  prepareCfInitializePayload,
  resolvePaymentMethodCode,
} from './lib/transaction.payload';

export type {
  AmountData,
  ApplyUpdatesPlan,
  BasketItem,
  BillingAddress,
  Buyer,
  CfInitializePayload,
  PaymentStatusOutcome,
  RenderingValues,
} from './lib/transaction.payload';
