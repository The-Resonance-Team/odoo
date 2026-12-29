// Public entry point: pure ports of Odoo 20 payment_redsys. Implementation
// lives in lib/ and is private (packages/README.md). The provider and
// transaction records, the HTTP routes, the redirect form, the data records,
// the views and the translations stay with the caller; docs/diff/payment_redsys.md
// maps every method to ported, gap or out of scope.

export type { ErrorCodeGroup, PaymentStatusMapping } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  ERROR_CODE_GROUPS,
  ERROR_CODE_MAPPING,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  genericPaymentMethodCode,
  redsysPaymentMethodCode,
} from './lib/const';

export { RETURN_URL, WEBHOOK_URL, decodeNotification, signaturesMatch } from './lib/controller';
export type { EncodedNotification } from './lib/controller';

export { decodeMerchantParameters, encodeMerchantParameters } from './lib/encoding';

export type { CurrencyInfo } from './lib/money';
export { toMajorCurrencyUnits, toMinorCurrencyUnits } from './lib/money';

export type {
  MerchantParametersInput,
  PartnerInfo,
  RenderingValues,
  RequestPayload,
  RequestPayloadInput,
  TokenInfo,
} from './lib/merchant-parameters';
export {
  prepareMerchantParameters,
  prepareRenderingValues,
  prepareRequestPayload,
} from './lib/merchant-parameters';

export type { ProviderFieldSpec } from './lib/provider';
export {
  FEATURE_SUPPORT,
  LIVE_BASE_URL,
  PROVIDER_FIELDS,
  PROVIDER_SELECTION_ADD,
  REDSYS_PROVIDER_CODE,
  TEST_BASE_URL,
  buildRequestUrl,
  defaultPaymentMethodCodes,
  parseRedsysResponse,
} from './lib/provider';

export type { RedsysReferenceInput } from './lib/reference';
export {
  REFERENCE_SEPARATOR,
  computeRedsysReference,
  initialProviderReference,
  referencePrefix,
} from './lib/reference';

export type {
  AmountData,
  PaymentData,
  TokenValues,
  TransactionState,
  UpdatesDecision,
} from './lib/response';
export {
  applyUpdatesDecision,
  extractAmountData,
  extractReference,
  extractTokenValues,
} from './lib/response';

export { calculateSignature } from './lib/signature';

export { joinUrl } from './lib/url';
