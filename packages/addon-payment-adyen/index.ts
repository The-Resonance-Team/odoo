// Public entry point: pure ports of Odoo 20 payment_adyen behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// models, HTTP controllers, views, assets and DML are not ported;
// docs/diff/payment_adyen.md maps every method to ported, out of scope or
// unknown.

export type { AdyenEndpoint, AdyenResultState } from './lib/constants';
export {
  API_ENDPOINT_VERSIONS,
  CURRENCY_DECIMALS,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  RESULT_CODES_MAPPING,
  getResultState,
} from './lib/constants';

export type { AdyenCurrency, AdyenFormattedAmount } from './lib/currency';
export {
  adyenDecimalOverride,
  getAdyenCurrencyDecimals,
  getAdyenFormattedAmount,
  toMajorCurrencyUnits,
  toMinorCurrencyUnits,
} from './lib/currency';

export type {
  AddressPartnerLike,
  AdyenPartnerAddress,
  AdyenPartnerAddresses,
  AdyenPartnerName,
  PartnerAddressesInput,
  SaleOrderAddresses,
  StreetDataLike,
} from './lib/partner';
export { formatPartnerAddress, formatPartnerName, includePartnerAddresses } from './lib/partner';

export type {
  InlineFormValues,
  InlineFormValuesInput,
  RequestHeadersInput,
  RequestUrlInput,
  AdyenFeatureSupport,
} from './lib/provider';
export {
  ADYEN_FEATURE_SUPPORT,
  buildRequestHeaders,
  buildRequestUrl,
  computeShopperReference,
  extractApiUrlPrefix,
  getDefaultPaymentMethodCodes,
  getInlineFormValues,
  hasAdyenTransaction,
  normalizeProviderValues,
  parseResponseError,
  partnerCountryCode,
} from './lib/provider';

export type {
  AmountRequestData,
  ApplicationInfo,
  LineItem,
  TokenPaymentRequestData,
  TokenPaymentRequestInput,
} from './lib/payload';
export {
  buildCaptureRequestData,
  buildRefundRequestData,
  buildTokenPaymentRequestData,
  buildVoidRequestData,
  getApplicationInfo,
  getCaptureDelayHours,
  getLineItems,
} from './lib/payload';

export type {
  DirectPaymentRequestData,
  DirectPaymentRequestInput,
  PaymentMethodsRequestData,
  PaymentMethodsRequestInput,
} from './lib/controller';
export {
  buildDirectPaymentRequestData,
  buildPaymentMethodsRequestData,
  getRedirectDetails,
  getReturnUrl,
} from './lib/controller';

export type {
  ExtractedAmountData,
  ExtractedTokenValues,
  SpecificProcessingValues,
  TransactionState,
  UpdatesInput,
  UpdatesPlan,
} from './lib/transaction';
export {
  extractAmountData,
  extractTokenValues,
  getSpecificProcessingValues,
  mapPaymentMethodCode,
  planUpdates,
} from './lib/transaction';

export type {
  ChildTransactionValues,
  ReferenceSearchClassification,
  ReferenceSearchKind,
  SearchDecision,
  SearchSnapshots,
  TransactionSnapshot,
} from './lib/search';
export {
  buildChildTransactionValues,
  classifyReferenceSearch,
  resolveReferenceSearch,
} from './lib/search';

export type { ShapedWebhookPaymentData, SignaturePayload } from './lib/webhook';
export {
  computeSignature,
  escapeSignatureValue,
  getWebhookResultCode,
  reshapeWebhookPaymentData,
} from './lib/webhook';

export type {
  ComponentConfiguration,
  InlineFormDecision,
  InlineFormInput,
  PaymentResponseLike,
  SubmitOutcome,
} from './lib/payment-form';
export {
  PAYMENT_STATUS_URL,
  adyenComponentConfiguration,
  classifySubmitOutcome,
  prepareInlineForm,
  shouldHideInputs,
} from './lib/payment-form';

export type { AdyenPaymentData, AdyenPaymentMethodData, AmountData } from './lib/types';
