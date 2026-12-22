/**
 * Public ECPay e-invoicing entry point: the pure, DB-free behavior of Odoo
 * 20's l10n_tw_edi_ecpay (tax-type codes and checks, invoice and allowance
 * payloads, pre-flight validators, send/allowance applicability, state and
 * button decisions, API response mappings and reversal values).
 * Implementation is private under lib/ (packages/README.md).
 *
 * The ORM models, views, reports, HTTP client (including the AES envelope),
 * attachments and data loading are out of scope; docs/diff/l10n-tw-edi-ecpay.md
 * maps every Odoo method to ported, gap or out of scope.
 */

export { floatRound } from './lib/round';
export type { RoundingMethod } from './lib/round';

export { convertUtcTimeToTwTime, transferTime } from './lib/time';
export { reformatPhoneNumber } from './lib/phone';

export {
  ECPAY_PRODUCTION_URL,
  ECPAY_STAGING_URL,
  ECPAY_TIMEOUT_SECONDS,
  ecpayApiUrl,
  isEcpayEnabled,
} from './lib/company';
export type { EcpayCompanyConfig } from './lib/company';

export { partnerIsCompanyForTw } from './lib/partner';
export type { TwPartnerCompanyInput } from './lib/partner';

export { convertToTwd } from './lib/currency';

export type { EcpayLineLike, EcpayTaxLike, EcpayTaxType } from './lib/ecpay';

export {
  checkTaxTypeConstraint,
  checkTaxTypeOnInvoiceLines,
  computeEcpayTaxType,
  determineTaxTypes,
  invoiceTypeFromTaxTypes,
  isZeroTaxRateFor,
  specialTaxTypeOnchange,
} from './lib/tax-type';
export type { EcpayTaxDetermination } from './lib/tax-type';

export { allowanceBaseLineRate, prepareItemList } from './lib/item-list';
export type {
  EcpayAllowanceAdjustment,
  EcpayItem,
  EcpayItemLine,
  EcpayItemListResult,
  EcpayReconciledPartial,
  PrepareItemListInput,
} from './lib/item-list';

export {
  checkBeforeGenerateInvoiceJson,
  checkBeforeGenerateIssueAllowanceJson,
} from './lib/checks';
export type {
  EcpayCheckPartner,
  InvoiceJsonCheckInput,
  InvoiceJsonCheckResult,
  IssueAllowanceCheckInput,
} from './lib/checks';

export { generateInvoiceJson, generateIssueAllowanceJson } from './lib/invoice-json';
export type {
  EcpayAllowanceJson,
  EcpayInvoiceJson,
  EcpayPayloadPartner,
  GenerateInvoiceJsonInput,
  GenerateIssueAllowanceJsonInput,
} from './lib/invoice-json';

export {
  ecpayRelateNumber,
  generateCreateBuyerJson,
  generateInvalidInvoiceJson,
  generatePrintInvoiceJson,
  generateQueryInvoiceInfoJson,
} from './lib/request-json';
export type {
  EcpayBuyerJson,
  EcpayInvalidInvoiceJson,
  EcpayPrintInvoiceJson,
  EcpayQueryInvoiceInfoJson,
  GenerateCreateBuyerJsonInput,
  GenerateInvalidInvoiceJsonInput,
  GeneratePrintInvoiceJsonInput,
  GenerateQueryInvoiceInfoJsonInput,
} from './lib/request-json';

export {
  ECPAY_INFO_ERROR_TITLE,
  ecpayAttachment,
  ecpayAttachmentName,
  ecpayJsonSource,
  ecpayWebServiceErrorTitle,
  extraEdiDefinitions,
  isTwEdiApplicable,
  isTwEdiIssueAllowanceApplicable,
  needEcpayFile,
  shouldRefreshEcpayInfo,
} from './lib/move-send';
export type {
  EcpayAttachment,
  EcpayAttachmentInput,
  EcpayExtraEdiKey,
  EcpayFileNeedInput,
  EcpayJsonSource,
  ExtraEdiDefinition,
  TwEdiMoveInput,
} from './lib/move-send';

export {
  cancelRequestAction,
  computeCarrierInfo,
  computeIsB2b,
  computeIsPrint,
  computeLoveCode,
  computeNeedCancelRequest,
  computeShowResetToDraft,
  draftResetPlan,
  printInvoiceGuard,
} from './lib/state';
export type {
  CarrierInfoValues,
  DraftResetPlan,
  DraftResetValues,
  EcpayCancelAction,
  EcpayPrintAction,
} from './lib/state';

export {
  allowanceEndpoint,
  allowanceResult,
  buyerCreationResult,
  invalidateGuard,
  invalidateResult,
  invoiceInfoResult,
  issueInvoiceResult,
  queryInvoiceInfoGuard,
} from './lib/api-results';
export type {
  AllowanceResponse,
  AllowanceValues,
  BuyerCreationResponse,
  EcpayApiResponse,
  InvalidateResponse,
  InvoiceInfoResponse,
  IssueInvoiceResponse,
  IssueInvoiceValues,
} from './lib/api-results';

export {
  agreementState,
  checkCancelReason,
  computeFromMoves,
  planModifyInvalidation,
  prepareDefaultReversalValues,
} from './lib/reversal';
export type { InvalidationPlanEntry, ReversalMoveValues } from './lib/reversal';
