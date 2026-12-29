// Public entry point: pure ports of Odoo 20 payment_nuvei behavior
// (payment provider credentials and currency support, the Nuvei checksum,
// redirect rendering values, notification interpretation and the controller
// decisions). Implementation lives in lib/ and is private
// (packages/README.md). ORM models, HTTP routes, views, XML data and
// translations are not ported; docs/diff/payment-nuvei.md maps every method to
// ported, gap or out of scope.

export {
  DEFAULT_PAYMENT_METHOD_CODES,
  FULL_NAME_METHODS,
  INTEGER_METHODS,
  LIVE_API_URL,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  RETURN_URL,
  SIGNATURE_KEYS,
  SUPPORTED_CURRENCIES,
  TEST_API_URL,
  WEBHOOK_URL,
  PAYMENT_STATUS_ROUTE,
} from './lib/constants';

export type { ProviderCredentialField } from './lib/provider';
export {
  PROVIDER_CODE_SELECTION,
  PROVIDER_CREDENTIAL_FIELDS,
  filterSupportedCurrencies,
  getApiUrl,
  getDefaultPaymentMethodCodes,
} from './lib/provider';

export type { SignatureFailure } from './lib/signature';
export { calculateSignature, verifySignature } from './lib/signature';

export type { RenderingPartner, RenderingValues, RenderingValuesInput } from './lib/rendering';
export { FullNameRequiredError, buildRenderingValues, roundAmount } from './lib/rendering';

export { splitPartnerName } from './lib/python';

export type { AmountData, InterpretedPaymentData, PaymentStateOutcome } from './lib/notification';
export {
  CANCELED_MESSAGE,
  MISSING_STATE_MESSAGE,
  extractAmountData,
  extractReference,
  interpretPaymentData,
  mapPaymentMethodCode,
} from './lib/notification';

export type {
  CheckoutReturnInput,
  CheckoutReturnPlan,
  WebhookInput,
  WebhookPlan,
} from './lib/controller';
export { checkAccessToken, planCheckoutReturn, planWebhook } from './lib/controller';
