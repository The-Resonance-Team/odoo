// Public entry point: pure ports of Odoo 20 payment_paypal (Odoo 20 @
// 67611077d3ee). Implementation lives in lib/ and is private
// (packages/README.md); docs/diff/payment_paypal.md maps every method to
// ported, gap or out of scope.

export {
  CAPTURE_WEBHOOK_EVENTS,
  CHECKOUT_WEBHOOK_EVENTS,
  DEFAULT_PAYMENT_METHOD_CODES,
  MERCHANT_WEBHOOK_EVENTS,
  OAUTH_FINALIZE_ROUTE,
  OAUTH_INIT_ROUTE,
  OAUTH_ODOO_CLIENT_ID,
  OAUTH_ODOO_PARTNER_ID,
  OAUTH_ODOO_TEST_CLIENT_ID,
  OAUTH_ODOO_TEST_PARTNER_ID,
  PAYMENT_CANCEL_ROUTE,
  PAYMENT_COMPLETE_ORDER_ROUTE,
  PAYMENT_RETURN_ROUTE,
  PAYMENT_STATUS_MAPPING,
  PAYPAL_PARTNER_ATTRIBUTION_ID,
  SENSITIVE_KEYS,
  SUPPORTED_CURRENCIES,
  VAULTING_CAPABILITY,
  VAULT_WEBHOOK_EVENTS,
  WEBHOOK_ROUTE,
} from './lib/const';
export type { PaypalPaymentStatusCategory } from './lib/const';

export {
  PAYPAL_ACCESS_TOKEN_EXPIRY_DEFAULT,
  PAYPAL_PROVIDER_CODE,
  PAYPAL_PROVIDER_FIELDS,
  PAYPAL_PROVIDER_SELECTION_LABEL,
  PAYPAL_TRANSACTION_FIELDS,
} from './lib/fields';

export { codePointLength, truncateCodePoints } from './lib/text';
export { floatRepr, pythonFloatStr } from './lib/float';
export { extractUrlParams, joinUrl, urlencode } from './lib/urls';

export { formatPartnerAddress, formatShippingAddress } from './lib/address';
export type {
  PaypalAddressValues,
  PaypalPartnerAddress,
  PaypalShippingAddressInput,
  PaypalShippingPartnerAddress,
} from './lib/address';

export { formatVaultPaymentSource, normalizePaymentData } from './lib/data';
export type {
  PaypalAmount,
  PaypalCapture,
  PaypalNormalizeOptions,
  PaypalPaymentData,
  PaypalPaymentSource,
  PaypalPurchaseUnit,
  PaypalVaultAttributes,
  PaypalVaultData,
} from './lib/data';

export {
  buildWebhookPayload,
  filterSupportedCurrencies,
  getCredentialsError,
  getDefaultPaymentMethodCodes,
  getFeatureSupportFields,
  getInlineFormValues,
  getMerchantIntegrationEndpoint,
  getOnboardingAction,
  getOnboardingStatusError,
  getOnboardingStatusValues,
  getResetCredentialsAction,
  getResetValues,
  getWebhookEvents,
  hasVaultingCapability,
  MISSING_ACCOUNT_ID_ERROR,
  PAYPAL_CREDENTIALS_ERROR,
} from './lib/provider';
export type {
  InlineFormValuesInput,
  PaypalCredentialsInput,
  PaypalOnboardingAction,
  PaypalOnboardingStatusResponse,
  PaypalOnboardingStatusValues,
  PaypalReloadAction,
  PaypalResetValues,
  PaypalWebhookPayload,
} from './lib/provider';

export {
  ACCESS_TOKEN_ERROR,
  buildRequestAuth,
  buildRequestHeaders,
  getAccessTokenValues,
  getApiUrl,
  getOauthClientId,
  getOauthPartnerId,
  isAccessTokenExpired,
  parseResponseError,
} from './lib/api';
export type {
  AccessTokenResponse,
  AccessTokenValues,
  PaypalErrorResponse,
  RequestAuthInput,
  RequestHeadersInput,
} from './lib/api';

export {
  CUSTOMER_LEFT_MESSAGE,
  extractAmountData,
  extractReference,
  extractTokenValues,
  getPaymentUpdatePlan,
  getPaypal3dsPolicy,
  getRenderingValues,
  getSpecificProcessingValuesMode,
  getSpecificRenderingValuesMode,
  PAYMENT_DECLINED_MESSAGE,
  selectPayerActionUrl,
} from './lib/transaction';
export type {
  Paypal3dsPolicy,
  PaypalAmountData,
  PaypalFlowContext,
  PaypalLink,
  PaypalProcessingMode,
  PaypalRenderingMode,
  PaypalRenderingValues,
  PaypalTokenValues,
  PaypalUpdateAction,
  PaypalUpdatePlan,
} from './lib/transaction';

export { prepareOrderPayload, preparePurchaseUnitsPayload } from './lib/order';
export type { PaypalOrderInput, PaypalProviderInfo } from './lib/order';

export { prepareLineItemsPayload } from './lib/line-items';
export type {
  PaypalAmountPayload,
  PaypalCurrency,
  PaypalItemPayload,
  PaypalLineItem,
  PaypalLineItems,
  PaypalLineItemsPayload,
} from './lib/line-items';

export {
  buildReturnUrls,
  prepareApmOrderPayload,
  prepareCardPaymentSourcePayload,
  preparePaymentSourcePayload,
  prepareSetupTokenPayload,
  splitPartnerName,
} from './lib/payment-source';
export type {
  PaypalApmOrderInput,
  PaypalCardPaymentSourceInput,
  PaypalPaymentSourceInput,
  PaypalSetupTokenInput,
  PaypalTokenInfo,
} from './lib/payment-source';

export {
  buildWebhookSignaturePayload,
  getCaptureNotificationData,
  getCaptureNotificationReference,
  getCaptureOrderCardFailure,
  getCheckoutNotificationUpdates,
  getMerchantNotificationMerchantId,
  getRedirectionAction,
  getSetupTokenExchangePayload,
  getSetupTokenExchangeRecord,
  getVaultNotificationOrderId,
  getWebhookHandler,
  isWebhookSignatureVerified,
  withCanceledStatus,
} from './lib/controller';
export type {
  PaypalCardFailure,
  PaypalCheckoutNotificationInput,
  PaypalRedirectionAction,
  PaypalWebhookHandler,
  PaypalWebhookSignaturePayload,
} from './lib/controller';

export {
  getCredentialsEndpoint,
  getOauthTokenRequestData,
  getOnboardingCredentialsValues,
  getOnboardingUrls,
  getOnboardingValidationError,
} from './lib/onboarding';
export type {
  PaypalCredentialsResponse,
  PaypalOnboardingUrls,
  PaypalOnboardingUrlsInput,
} from './lib/onboarding';

export {
  buildPaypalSdkUrl,
  getButtonVisibilityActions,
  getInlineFormPlan,
  getMethodConfig,
  getPayerActionUrlParams,
  PAYPAL_SDK_METHODS,
  PAYPAL_SDK_PARTNER_ATTRIBUTION_ID,
  shouldApplyGenericButtonVisibility,
} from './lib/frontend';
export { getDisplayNamePadding } from './lib/token';

export type {
  PaypalButtonVisibilityAction,
  PaypalInlineFormPlan,
  PaypalMethodConfig,
  PaypalSdkParamsInput,
} from './lib/frontend';
