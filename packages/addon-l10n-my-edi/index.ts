// Public entry point of the Malaysian MyInvois EDI port: pure behavior of
// Odoo 20's l10n_my_edi. Implementation lives in lib/ and is private
// (packages/README.md). Recordsets, HTTP, views, reports, data loading and
// cron wiring are not ported; docs/diff/l10n-my-edi.md maps every method.

export type {
  DocumentTypeCode,
  MalaysianTaxType,
  MoveType,
  MyInvoisDocumentRef,
  MyInvoisError,
  MyInvoisState,
  PartnerRef,
  PartyRole,
} from './lib/types';

export type { AddressPartner } from './lib/address';
export { COUNTRY_CODE_MAP, countryCodeToAlpha3, countrySubentityCode } from './lib/address';

export type {
  PartyIdentification,
  PartyIdentificationInput,
  TinPartner,
  TinValidationInput,
} from './lib/partner';
export {
  commercialFields,
  displayTinWarning,
  frontendWritableFields,
  getTinForMyinvois,
  hasTooManySstNumbers,
  identificationNumberPlaceholder,
  industrialClassificationOrDefault,
  industryClassificationDisplayName,
  partyIdentificationIds,
  tinValidationError,
  tinValidationStateFromProxy,
} from './lib/partner';

export type { TaxCategoryValues, TaxGroupingKey, TaxSnapshot } from './lib/tax';
export {
  computeMalaysianTaxType,
  displayTaxExemptionReason,
  taxCategoryValues,
  taxGroupingKey,
} from './lib/tax';

export type { ClassificationCode } from './lib/classification';
export {
  CLASSIFICATION_CODES,
  CLASSIFICATION_LIST_ID,
  commodityClassificationCode,
  lineClassificationCode,
} from './lib/classification';

export type {
  BillingReference,
  DocumentTypeDecision,
  DocumentTypeInvoice,
  OriginalDocumentInput,
  RefundDetails,
} from './lib/document-type';
export {
  billingReferences,
  getDocumentTypeCode,
  getOriginalDocumentId,
  getRefundDetails,
  isAdjustmentCode,
  isDebitNotesUsed,
  isSelfBilledCode,
  selfBilledDocumentRef,
  usesSupplierDocumentRef,
} from './lib/document-type';

export type { InvoiceSequence } from './lib/consolidation';
export {
  GENERAL_PUBLIC_TIN,
  MAX_LINE_COUNT_PER_INVOICE,
  consolidatedLineName,
  generalPublicPartnerValues,
  isConsolidatedInvoice,
  isConsolidatedInvoiceRefund,
  isRefundDocument,
  moveTypeCheckError,
  splitConsolidatedInvoiceRecordInLines,
  splitInvoicesInLines,
} from './lib/consolidation';

export type { ConsolidationMove, ConsolidationPartner } from './lib/consolidation-domain';
export {
  consolidationCandidateDomain,
  consolidationJournalClauses,
  consolidatedInvoicePartnerDomain,
  isConsolidationEligiblePartner,
  splitConsolidationCandidates,
} from './lib/consolidation-domain';

export type { ConsolidationBatch, ConsolidationBatchInvoice } from './lib/consolidation-batches';
export { consolidatedDocumentBatches } from './lib/consolidation-batches';

export type {
  DocumentPaidAmounts,
  ExchangeRateValues,
  PaidAmounts,
  ReconciledPartial,
} from './lib/amounts';
export {
  compareAmounts,
  documentPaidAmounts,
  exchangeRateValues,
  paidAmounts,
  prepaidAmount,
  roundHalfUp,
} from './lib/amounts';

export type {
  AdditionalDocumentReference,
  DocumentInvoiceParties,
  DocumentPartySelection,
  IssueTimestamp,
  PartyRef,
} from './lib/header';
export {
  additionalDocumentReferences,
  deliveryPartyAdded,
  headerDocumentId,
  issueTimestamp,
  paymentTermsNote,
  selectDocumentParties,
} from './lib/header';

export type {
  ConstraintLine,
  ConstraintPartner,
  DocumentConstraintsInput,
  ValidationMessageParams,
} from './lib/validation';
export {
  E164_PATTERN,
  exportDocumentConstraints,
  formatPhoneNumber,
  requiredPartnerFieldError,
  validationConstraintKey,
  validationErrorMessage,
} from './lib/validation';

export type { DocumentStateLike, StatusUpdateCheck, SubmissionDocumentUpdate } from './lib/state';
export {
  CANCELLED_STATES,
  MAX_SUBMISSION_UPDATE,
  SUBMISSION_MAX_SIZE,
  checkCanUpdateStatus,
  computeEdiState,
  documentDeletable,
  getActiveDocument,
  highlightSendButton,
  invoiceSentError,
  isDebitSequenceUsed,
  isDueForStatusUpdate,
  isMyinvoisApplicable,
  needCancelRequest,
  parseValidationFields,
  showResetToDraftButton,
  stateCancelsInvoices,
  statusChangeMessage,
  statusUpdateReasonError,
  statusRetryAt,
  stripTimezone,
  submissionBatches,
  submissionDocumentUpdate,
} from './lib/state';

export { isMyinvoisSideError, mapMyinvoisError } from './lib/errors';

export type { ProxyIdentificationResult, ProxyMode, ProxyUserSnapshot } from './lib/proxy';
export {
  contactProxyError,
  isBranch,
  proxyIdentification,
  proxyUserForMode,
  proxyUserRegistrationError,
  proxyUrls,
  selectProxyUser,
  showSoleProprietor,
} from './lib/proxy';

export { startingSequence } from './lib/sequence';

export {
  consolidationDefaultDates,
  consolidationWizardContext,
  journalDocumentsActionContext,
  statusUpdateActionContext,
} from './lib/contexts';

export { myinvoisPortalHost, myinvoisQrValue } from './lib/qr';
