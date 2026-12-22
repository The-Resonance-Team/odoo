// Public entry point: pure ports of Odoo 20 l10n_eg_edi_eta behavior.
//
// The ETA HTTP client, ORM fields and computes, data files, views, reports,
// wizards and the thumb-drive middleware are not ported; docs/diff/l10n-eg-edi-eta.md
// maps every Odoo method to Ported, Gap or Out of scope.

export {
  ETA_ENDPOINTS,
  ETA_DOMAINS,
  ETA_REQUEST_ERRORS,
  etaApiDomain,
  etaInvoiceDomain,
  etaInvoiceUrl,
  etaProductCodesUrl,
  etaReceiptUrl,
  etaAccessTokenRequest,
  etaHeaders,
  etaRequestTimeout,
  etaTokenDomain,
  parseEtaError,
} from './lib/client';
export type { EtaAccessTokenRequest, EtaErrorPayload, EtaHeaders, EtaMode } from './lib/client';

export {
  ETA_TOKEN_DEFAULT_LIFETIME,
  ETA_TOKEN_EXPIRY_MARGIN,
  etaDocumentType,
  etaOriginMove,
  etaSigningSetupError,
  etaTokenExpiry,
  etaIsSignable,
  isEtaApplicable,
  isEtaExport,
  parseTokenLifetime,
} from './lib/document';
export type {
  EtaApiMode,
  EtaApplicabilityInput,
  EtaDocumentTypeInput,
  EtaSignableInput,
  EtaSigningSetupInput,
} from './lib/document';

export {
  ETA_DEFAULT_INVOICING_THRESHOLD,
  etaPartnerTaxType,
  hasEtaMissingAddressData,
  prepareEtaAddressData,
} from './lib/partner';
export type {
  EtaAddressData,
  EtaAddressPartner,
  EtaMissingAddressInput,
  EtaPartnerTaxType,
  EtaTaxTypePartner,
} from './lib/partner';

export {
  ediRound,
  exchangeCurrencyRate,
  floatCompare,
  floatIsZero,
  floatRound,
  jsonFloatRound,
} from './lib/rounding';
export type {
  ExchangeRateInput,
  ExchangeRateLine,
  RoundOptions,
  RoundPrecision,
  RoundingMethod,
} from './lib/rounding';

export { computeEtaUuid, serializeEtaDocument } from './lib/serialize';

export {
  ETA_DUMMY_SUBMISSION_ID,
  ETA_INVOICE_DUMMY_RESPONSE,
  ETA_INVOICE_SUBMISSION_STATES,
  ETA_SUBMISSION_STATES,
  ETA_SUBMISSION_STATE_LABELS,
  etaBarcodeUrl,
  etaCancelErrorMessage,
  etaHideResetToDraftButton,
  etaInvoiceLongId,
  etaInvoiceUuid,
  etaIsAcceptedOrTest,
  etaIsCancellableOnEta,
  etaIsLatestSubmission,
  etaLastSubmission,
  etaLongIdFromResponseJson,
  etaMergeResponseIntoDocument,
  etaPdfFetchError,
  etaQrCodeValue,
  etaResetToDraftValues,
  etaResponseForInvoice,
  etaSubmissionOutcome,
  etaSubmissionState,
} from './lib/submission';
export type {
  EtaMoveStateInput,
  EtaQrCodeInput,
  EtaResetToDraftInput,
  EtaSubmissionLike,
  EtaSubmissionOutcome,
  EtaSubmissionOutcomeInput,
} from './lib/submission';

export {
  etaCodeParts,
  etaGlobalGroupingFunction,
  etaLineGroupingFunction,
  etaTotalGroupingFunction,
  prepareEtaInvoiceLinesData,
} from './lib/invoice-lines';
export type {
  EtaInvoiceLine,
  EtaInvoiceLineData,
  EtaInvoiceLinesOptions,
  EtaLineTotals,
  EtaPreparedLine,
  EtaTax,
  EtaGlobalGroupingKey,
  EtaTaxableItem,
  EtaTaxGroupingKey,
  EtaUnitValue,
} from './lib/invoice-lines';

export { buildEtaInvoice, formatEtaDate, formatEtaDateTime } from './lib/invoice';
export type { EtaInvoice, EtaInvoiceInput, EtaTaxTotal } from './lib/invoice';

export { getEtaAlerts } from './lib/alerts';
export type {
  EtaAlert,
  EtaAlertLine,
  EtaAlertMove,
  EtaAlertOptions,
  EtaAlertPartner,
  EtaAlertProduct,
} from './lib/alerts';

export { ETA_EXTRA_EDIS, etaExtraEdiMode, splitEtaMoves } from './lib/extra-edi';
export type { EtaExtraEdi, EtaSendSplit } from './lib/extra-edi';

export { convertUomQuantity, etaWeightUnitType, weightUomFromConfigParam } from './lib/uom';
export type { EtaUom, WeightUom } from './lib/uom';

export {
  ETA_ATTACHMENT_GUARD,
  ETA_DETACHED_FIELDS,
  etaAttachmentDeletionError,
} from './lib/attachment';
export type { EtaGuardedAttachment, EtaGuardedMove } from './lib/attachment';

export { etaCurrencyRateWarning } from './lib/currency-rate';
export type { EtaCurrencyRateInput, EtaCurrencyRateWarning } from './lib/currency-rate';

export { etaActivityTypeDisplayName } from './lib/activity-type';
