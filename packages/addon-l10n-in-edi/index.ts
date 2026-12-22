// Public entry point: pure ports of Odoo 20 l10n_in_edi (the e-invoice JSON
// payload builders and validators, GSTIN helpers, export and state decisions,
// action/context builders and error handling). Implementation lives in lib/
// and is private (packages/README.md). docs/diff/l10n-in-edi.md maps every
// method to ported, gap or out of scope.

export type {
  EdiAddress,
  EdiApiError,
  EdiApiResponse,
  EdiAttachment,
  EdiInvoiceJson,
  EdiIrnPayload,
  EdiItem,
  EdiLine,
  EdiLineTaxDetails,
  EdiMove,
  EdiPartner,
  EdiResponseData,
  EdiSellerBuyer,
  EdiState,
  EdiTax,
  EdiTaxDetailEntry,
  EdiTaxDetailMap,
  EdiTaxDetails,
  EdiTaxDetailsByCode,
} from './lib/types';

export { extractDigits, isServiceHsn, roundValue } from './lib/rounding';
export { truncateCodePoints } from './lib/text';
export { documentDateString } from './lib/dates';
export { TEST_GST_NUMBER, TEST_GST_NUMBER_BVM, isValidGstin } from './lib/gstin';
export { codeNumber, getTaxDetailsByLineCode } from './lib/tax-details';

export type { PartnerDetailsOptions } from './lib/partners';
export {
  getEdiPartnerDetails,
  optionalFieldValidation,
  strictPartnerValidation,
} from './lib/partners';

export type { EdiValidationLine, LineDetailsInput, LineValidationAlert } from './lib/lines';
export {
  checkInvalidHsnCode,
  checkLineValidation,
  getLineDetails,
  isGlobalDiscount,
} from './lib/lines';

export {
  getDocumentType,
  getSupplyType,
  isInboundMoveType,
  isSaleDocument,
  statesAreEqual,
} from './lib/document';

export type { NegativeLinesOptions } from './lib/negative-lines';
export { manageNegativeLines } from './lib/negative-lines';

export type { EdiInvoiceInput } from './lib/payload';
export { generateInvoiceJson } from './lib/payload';

export type { AddressCheckInput, EinvoiceAlert } from './lib/validation';
export {
  cancelRequestPlan,
  collectEinvoiceAlerts,
  EINVOICE_ELIGIBLE_SECTIONS,
  isContentComputed,
  isEinvoiceEligible,
  isInEdiApplicable,
  needCancelRequest,
  statusAfterDraft,
  statusAfterPost,
} from './lib/validation';

export type { CancelResponsePlan, SendErrorPlan } from './lib/errors';
export {
  cancelResponsePlan,
  checkDuplicateIrnMismatch,
  connectionErrors,
  EDI_ERROR_CODES,
  formatErrors,
  hasErrorCode,
  iapBuyCreditsMessage,
  missingTokenErrors,
  planSendError,
  shouldRefetchIrn,
} from './lib/errors';

export type { TokenDecision } from './lib/auth';
export { authenticateParams, tokenDecision, tokenExpiryToUtc, tokenIsValid } from './lib/auth';

export type { EdiAttachmentKind, GspDeprecationWarning } from './lib/actions';
export {
  CANCEL_REASON_LABELS,
  cancelPayload,
  cancelWizardContext,
  connectParams,
  ediAttachmentName,
  exportContentAction,
  getIrnDocDetailsParams,
  gspDeprecationWarning,
  journalDashboardApplies,
  pendingInvoicesAction,
  shouldRetryWithNewToken,
  unlinkAttachmentBlocked,
} from './lib/actions';
