// Public entry point: pure ports of the Odoo 20 payment_payu addon.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// models, controllers, views, data and translations are not ported;
// docs/diff/payment_payu.md maps every method to ported, out of scope or
// unknown.

export {
  PAYU_CREDENTIAL_FIELDS,
  PAYU_DEFAULT_PAYMENT_METHOD_CODES,
  PAYU_OAUTH_RETURN_ROUTE,
  PAYU_OAUTH_URL,
  PAYU_PARTNER_API_URL,
  PAYU_PAYMENT_API_LIVE_URL,
  PAYU_PAYMENT_API_TEST_URL,
  PAYU_PAYMENT_METHODS_MAPPING,
  PAYU_PAYMENT_METHODS_RESPONSE_MAPPING,
  PAYU_PAYMENT_RETURN_ROUTE,
  PAYU_PAYMENT_STATUS_MAPPING,
  PAYU_PROVIDER_CODE,
  PAYU_SIGNATURE_KEYS,
  PAYU_SUPPORTED_CURRENCIES,
  PAYU_WEBHOOK_ROUTE,
} from './lib/constants';
export type {
  PayuCredentialField,
  PayuPaymentState,
  PayuSignatureDirection,
} from './lib/constants';

export { checkPayuSignature, generatePayuSignature } from './lib/signature';
export type {
  PayuSignatureCheck,
  PayuSignatureData,
  PayuSignatureOptions,
  PayuSignatureValue,
} from './lib/signature';

export {
  buildPayuRequestHeaders,
  buildPayuRequestUrl,
  filterPayuSupportedCurrencies,
  missingPayuCredentials,
  parsePayuErrorResponse,
  payuDefaultPaymentMethodCodes,
  payuResetValues,
} from './lib/provider';
export type { PayuCredentials, PayuRequestUrlOptions } from './lib/provider';

export {
  applyPayuPaymentData,
  buildPayuRenderingValues,
  extractPayuAmountData,
  extractPayuReference,
  mapPayuPaymentMethodCode,
} from './lib/transaction';
export type {
  PayuAmountData,
  PayuApplyResult,
  PayuCallbackData,
  PayuCallbackValue,
  PayuRenderingParams,
  PayuRenderingValues,
  PayuRenderingValuesInput,
} from './lib/transaction';

export {
  buildPayuAccessTokenPayload,
  buildPayuAuthorizationErrorContext,
  buildPayuCredentialEndpoint,
  buildPayuCredentialsWriteValues,
  buildPayuOnboardingUrl,
  buildPayuProviderRedirectUrl,
  checkPayuOnboardingCurrency,
  checkPayuOnboardingProvider,
  extractPayuOAuthCredentials,
  parsePayuAuthorizationReturn,
} from './lib/onboarding';
export type {
  PayuAuthorizationReturn,
  PayuOAuthCredentials,
  PayuOnboardingUrlValues,
} from './lib/onboarding';
