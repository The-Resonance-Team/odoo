// Public entry point: pure ports of Odoo 20 pos_bancontact_pay behavior
// (Bancontact Pay & Wero POS payment provider: constants, JWS signature
// validation decisions, webhook decisions, payment request/constraint
// decisions, and POS notification/cancel decisions). Implementation lives in
// lib/ and is private (packages/README.md).
//
// The ORM models, HTTP controllers, QR sticker image rendering (PIL), POS
// OWL components/templates, assets, and actual Bancontact HTTP calls are not
// ported; docs/diff/pos_bancontact_pay.md maps each Odoo source to ported,
// gap, or out of scope.

export {
  API_URLS,
  BANCONTACT_USAGES,
  DEFAULT_BANCONTACT_USAGE,
  IAT_KEY,
  ISS_KEY,
  ISS_VALUE,
  JTI_KEY,
  JWKS_TTL_HOURS,
  LOG_PREFIX,
  MAX_SKEW_SECONDS,
  PATH_KEY,
  PAYMENT_PROVIDER,
  PAYMENT_PROVIDER_LABEL,
  SUB_KEY,
  SUPPORTED_CURRENCIES,
  WEBHOOK_FINAL_STATUSES,
} from './lib/const';
export type {
  BancontactApiTarget,
  BancontactEnvironment,
  BancontactUsage,
  BancontactWebhookStatus,
} from './lib/const';

export {
  BancontactSignatureValidationError,
  HTTP_ERRORS,
  formatBancontactHttpError,
  resolveBancontactHttpError,
} from './lib/errors';
export type { BancontactHttpError, BancontactHttpErrorKind } from './lib/errors';

export {
  assertJwkUsableForSignature,
  b64urlDecode,
  b64urlEncodeBytes,
  buildJwkCache,
  extractJwsParts,
  isJwkCacheFresh,
  resolveJwkAfterRefresh,
  resolveJwkFromCache,
  selectJwkByKid,
} from './lib/signature';
export type { ExtractedJws, Jwk, JwkCache, ProtectedHeader } from './lib/signature';

export {
  normalizeHttps,
  parseIat,
  validateCriticalHeaders,
  verifyBancontactSignature,
  verifyJwsSignature,
} from './lib/signature.verify';
export type { VerifySignatureInput } from './lib/signature.verify';

export {
  decideBancontactWebhook,
  getWebhookNotification,
  isBancontactPaymentFinalized,
  isBancontactWebhookStatus,
  isPaymentMethodConfiguredOnPos,
  isSupportedBancontactPaymentMethod,
  parsePositiveInt,
} from './lib/webhook';
export type {
  BancontactWebhookPayload,
  PaymentMethodRef,
  PaymentRef,
  PosConfigRef,
  WebhookDecision,
} from './lib/webhook';

export {
  BANCONTACT_DEFAULT_USAGE,
  BANCONTACT_PAYMENT_EXTRA_FIELDS,
  BANCONTACT_POS_DATA_FIELDS,
  buildDisplayPaymentRequest,
  buildStickerPaymentRequest,
  canCancelBancontactPayment,
  canCreateBancontactPayment,
  canFetchBancontactSticker,
  checkBancontactCurrency,
  checkBancontactStickerSinglePosConfig,
  getBancontactApiUrl,
  getBancontactCurrencyName,
  getBancontactStickerDownloadUrl,
  getBancontactStickerImageRequest,
  getCallbackUrl,
  getExternalQrProviderSelection,
  getPosDataFields,
  isBancontactProvider,
  isSupportedBancontactCurrency,
  normalizeBancontactQrCodeUrl,
  normalizeBancontactReference,
  prepareBancontactPaymentRequest,
  toBancontactAmountCents,
} from './lib/payment-method';
export type { BancontactPaymentCreateInput, BancontactPaymentMethod } from './lib/payment-method';

export {
  checkCompanyCurrencyForBancontact,
  checkJournalCurrencyForBancontact,
  checkBancontactStickerConfigAssignment,
  filterDefaultPaymentMethods,
  getAdditionalPaymentFields,
} from './lib/config';
export type { PaymentMethodLike, PosConfigLike } from './lib/config';

export {
  bancontactForceCancelPatch,
  bancontactForceDonePatch,
  bancontactHandlePaymentResponse,
  checkBancontactOrderPayment,
  decideBancontactNotification,
  getBancontactCancelForceDecision,
  getBancontactErrorMessage,
  isBancontactPaymentLine,
  shouldCreateBancontactPayment,
  shouldDisplayQrForUsage,
} from './lib/pos';
export type {
  BancontactNotification,
  BancontactPosUsage,
  CheckOrderResult,
  NotificationDecision,
  PosOrderLike,
  PosPaymentLineLike,
} from './lib/pos';
