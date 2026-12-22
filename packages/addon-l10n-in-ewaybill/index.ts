// Public entry point: pure ports of Odoo 20 l10n_in_ewaybill (the e-waybill
// JSON payload builders, validation checks, partner helpers, GSTIN check and
// error handling). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/l10n-in-ewaybill.md maps every method to
// ported, gap or out of scope.

export type {
  EwaybillLine,
  EwaybillMove,
  EwaybillPartner,
  EwaybillState,
  EwaybillTax,
  EwaybillTaxDetails,
  EwaybillType,
  TaxDetailEntry,
  TaxDetailMap,
  TaxDetailsByCode,
} from './lib/types';

export { extractDigits, isServiceHsn, l10nInRoundValue } from './lib/rounding';

export { convertStrDatetimeToDate, documentDateString, transportDocDateString } from './lib/dates';

export { TEST_GST_NUMBER, TEST_GST_NUMBER_BVM, isValidGstin } from './lib/gstin';

export type {
  EwaybillDocumentDetails,
  EwaybillEditableFlags,
  EwaybillSellerBuyerDetails,
} from './lib/document';
export {
  computeIsEditable,
  getBillingPartner,
  getDocumentDetails,
  getSellerBuyerDetails,
  isInboundMoveType,
  isIncoming,
  isOutboundMoveType,
  isPurchaseDocumentType,
  supplyType,
} from './lib/document';

export {
  checkGstTreatment,
  checkPartners,
  checkPincode,
  checkTransporter,
  getPartnerStateCode,
  validatePartner,
} from './lib/partners';

export type { EwaybillTaxPayloadInput } from './lib/tax-details';
export {
  getEwaybillLineDetails,
  getTaxDetailsByLineCode,
  prepareEwaybillTaxDetailsJsonPayload,
} from './lib/tax-details';

export type {
  EwaybillBaseInput,
  EwaybillPayloadInput,
  EwaybillTransportationInput,
} from './lib/payload';
export {
  ewaybillGenerateDirectJson,
  getTransactionType,
  prepareEwaybillBaseJsonPayload,
  prepareEwaybillTransportationJsonPayload,
} from './lib/payload';

export type { EwaybillValidationInput } from './lib/checks';
export {
  checkConfiguration,
  checkDocumentNumber,
  checkInvalidHsnCode,
  checkLines,
  checkState,
} from './lib/checks';

export type { EwaybillErrorEntry, EwaybillErrorResponse, EwaybillWarning } from './lib/errors';
export {
  EWAYBILL_ERROR_CODES,
  EWayBillError,
  errorBlockingLevel,
  findMissingErrorMessage,
  setMissingErrorMessage,
  takeInternalWarnings,
} from './lib/errors';

export type { EwaybillAttachmentData, ZeroDistanceAlertResult } from './lib/ewaybill';
export {
  CANCEL_REASON_LABELS,
  computeVehicleType,
  displayName,
  exportContentAction,
  extractAttachmentData,
  getCancellationRequestVals,
  getDefaultHelpMessage,
  handleZeroDistanceAlertIfPresent,
} from './lib/ewaybill';
