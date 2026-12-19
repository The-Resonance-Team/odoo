// Public entry point: pure ports of Odoo 20 `payment` behavior.
//
// The payment engine's decisions, computes and value builders live in
// `lib/` and are private (packages/README.md). This file is the only public
// surface. Network calls, ORM writes, crons, controllers, views and the
// provider-specific modules are not ported; docs/diff/payment.md maps every
// method to ported, gap or out of scope.

// Shared value types.
export type {
  FeatureSupportLevel,
  TransactionOperation,
  TransactionState,
  UiWarning,
} from './lib/payment-types';

// ISO tables from const.py.
export { CURRENCY_MINOR_UNITS, currencyMinorUnits } from './lib/tables/currency-minor-units';
export { COUNTRY_NUMERIC_CODES } from './lib/tables/country-numeric-codes';
export { REPORT_REASONS_MAPPING, type ReportReason } from './lib/tables/report-reasons';

// Availability report.
export type { AvailabilityEntry, AvailabilityReport, ReportCategory } from './lib/report';
export { addToReport } from './lib/report';

// utils.py.
export type { AccessTokenValue } from './lib/access-token';
export { checkAccessToken, generateAccessToken } from './lib/access-token';
export { generateIdempotencyKey } from './lib/idempotency';
export {
  computeReference,
  computeReferencePrefix,
  matchesSqlLike,
  normalizeReferencePrefix,
  singularizeReferencePrefix,
  type ComputeReferenceOptions,
} from './lib/reference';
export type { CurrencyRef } from './lib/amount-units';
export { toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/amount-units';
export { getLanguageCode } from './lib/language-code';
export { formatPartnerAddress, splitPartnerName } from './lib/partner-values';
export { constantTimeEquals, verifySignature } from './lib/signature';
export { extractUrlParams } from './lib/url-params';

// logging.py.
export { maskSensitiveData, maskSensitiveString } from './lib/logging';

// payment.method.
export type { DisplayOrderFields } from './lib/payment-method';
export {
  canReturnPaymentMethodImage,
  canUnlinkPaymentMethod,
  computeIsPrimary,
  deduplicateByCode,
  findIncompatibleManualCapturePaymentMethods,
  groupPrimaryPaymentMethodIds,
  searchIsPrimaryDomain,
  sortByDisplayOrder,
  warnBeforeDisablingTokens,
} from './lib/payment-method';

// payment.token.
export {
  buildDisplayName,
  checkPartnerIsNotPublic,
  checkTokenCanBeUnarchived,
} from './lib/payment-token';

// payment.provider.
export type { FeatureSupport } from './lib/payment-provider';
export {
  buildAddPaymentMethodAction,
  buildResetValues,
  buildViewPaymentTokensAction,
  buildViewPaymentTransactionsAction,
  checkCompanyChange,
  checkProviderDeletable,
  computeAvailableCurrencyIds,
  defaultFeatureSupport,
  findMissingRequiredProviderFields,
  getCode,
  getDefaultPaymentMethodCodes,
  getPaymentMethodsFromCode,
  getProviderDomain,
  getRemovalValues,
  getSupportedCurrencyIds,
  onchangeIsLiveToggleIsPublished,
  selectDefaultPaymentMethodsToActivate,
  shouldKeepPostProcessingCronActive,
  warnBeforeDisablingProviderTokens,
} from './lib/payment-provider';

// Provider, payment method and token availability.
export type {
  FindAvailableProvidersOptions,
  ProviderAvailabilityRecord,
} from './lib/provider-availability';
export { findAvailableProviders } from './lib/provider-availability';
export type {
  FindAvailablePaymentMethodsOptions,
  PaymentMethodAvailabilityRecord,
} from './lib/payment-method-availability';
export { findAvailablePaymentMethods } from './lib/payment-method-availability';
export type { AvailableTokenRecord } from './lib/provider-tokens';
export {
  getValidationAmount,
  getValidationCurrency,
  isTokenAvailable,
} from './lib/provider-tokens';
export { isTokenizationRequired } from './lib/provider-availability';

// payment.transaction state machine.
export type { SourceStateUpdate, StateClassification, StateUpdate } from './lib/transaction-state';
export {
  ALLOWED_SOURCE_STATES,
  buildStateUpdate,
  canUpdateState,
  classifyByState,
  computeSourceTransactionState,
  findAuthorizedStateUnsupported,
  isTokenAllowed,
} from './lib/transaction-state';

// payment.transaction processing.
export type { AmountData, AmountValidation, ProcessPlan } from './lib/transaction-process';
export {
  buildTokenCreateValues,
  checkProviderIsActive,
  checkWriteAllowed,
  defaultAmountData,
  defaultTokenValues,
  extractReference,
  planProcessing,
  requiresPaymentInstructions,
  shouldCreateToken,
  validateAmount,
} from './lib/transaction-process';

// payment.transaction create values.
export type {
  BuildTransactionCreateValuesOptions,
  TransactionPartnerValues,
} from './lib/transaction-create';
export {
  buildTransactionCreateValues,
  defaultSpecificCreateValues,
} from './lib/transaction-create';

// payment.transaction values, messages and actions.
export type {
  ProcessingValuesHooks,
  ProcessingValuesInput,
  StatusNotification,
} from './lib/transaction-values';
export {
  buildProcessingValues,
  buildStatusNotification,
  computePrimaryPaymentMethodId,
  defaultLineItems,
  defaultMandateValues,
  defaultSpecificProcessingValues,
  defaultSpecificRenderingValues,
  getLastTransaction,
  postProcessDefault,
} from './lib/transaction-values';
export type { ProviderMessages } from './lib/transaction-messages';
export {
  PROVIDER_MESSAGE_DEFAULTS,
  getReceivedMessage,
  getSentMessage,
  getStatusMessage,
} from './lib/transaction-messages';
export type { ActionNotification } from './lib/transaction-actions';
export {
  buildActionFeedbackNotification,
  buildChildTransactionsAction,
  buildPaymentDataAction,
  buildRefundAction,
  checkRefundable,
  checkVoidable,
  shouldOpenCaptureWizard,
} from './lib/transaction-actions';

// payment.transaction child operations and post-processing.
export type { ChildTransactionValues, SourceTransactionValues } from './lib/transaction-operations';
export { buildChildTransactionValues, resolveOperationAmount } from './lib/transaction-operations';
export { selectTransactionsToPostProcess } from './lib/transaction-post-processing';

// payment.capture.wizard.
export type {
  CaptureChildTransaction,
  CapturePlanEntry,
  CaptureTransaction,
} from './lib/capture-wizard';
export {
  checkCaptureConstraints,
  computeAmountToCapture,
  computeAuthorizedAmount,
  computeAvailableAmount,
  computeCapturedAmount,
  computeHasDraftChildren,
  computeHasRemainingAmount,
  computeSupportPartialCapture,
  computeVoidedAmount,
  isAmountToCaptureValid,
  planCapture,
} from './lib/capture-wizard';

// payment.link.wizard.
export type { QueryValue } from './lib/link-wizard';
export {
  buildPaymentLink,
  computeCompanyId,
  computeWarningMessage,
  prepareAccessToken,
  prepareAnchor,
  prepareQueryParams,
  prepareUrl,
  urlEncodeQuery,
} from './lib/link-wizard';

// res.company, res.country, res.config.settings, res.partner.
export type { OnboardingPaymentModule } from './lib/res-company';
export { computeOnboardingPaymentModule } from './lib/res-company';
export { computeProviderSupport } from './lib/res-country';
export type { ProviderConfigCandidate } from './lib/res-config-settings';
export { buildViewInstalledProviderAction, findInstalledProvider } from './lib/res-config-settings';
export { computePaymentTokenCount, getManageableTokenPartnerIds } from './lib/res-partner';

// ir.http, ir.websocket and portal.entry.
export { getTranslationFrontendModulesName } from './lib/ir-http';
export type { ParsedTransactionChannel } from './lib/ir-websocket';
export {
  buildBusChannelList,
  parseTransactionChannel,
  resolveTransactionChannel,
  shouldResendTransactionStatus,
} from './lib/ir-websocket';
export { shouldShowPaymentMethodsEntry } from './lib/portal-entry';

// Field defaults.
export {
  PAYMENT_METHOD_DEFAULTS,
  PAYMENT_PROVIDER_DEFAULTS,
  PAYMENT_TOKEN_DEFAULTS,
  PAYMENT_TRANSACTION_DEFAULTS,
  PAY_LATER_LABEL,
  PAY_NOW_LABEL,
} from './lib/defaults';
