// Public entry point: pure ports of Odoo 20 l10n_hr_edi behavior (CIUS HR UBL
// export decisions and nodes, Croatian fiscalization numbers and sequence
// format, payment-unreported predicates, import decisions, sending
// constraints and MojEracun state and API planning). Implementation lives in
// lib/ and is private (packages/README.md). The ORM models, views, reports,
// data loading and HTTP client are not ported;
// docs/diff/l10n-hr-edi.md maps every method to ported, gap or out of scope.

export { HrSequenceError, MojEracunServiceError } from './lib/errors';

export type {
  HrDomain,
  HrInvoiceReferenceInput,
  HrProcessType,
  HrProcessTypeCheckInput,
  HrSendAddendumInput,
  HrSendAddendumValues,
} from './lib/fiscalization';
export {
  HR_PROCESS_TYPES,
  checkHrProcessType,
  computeHrProcessType,
  computeHrShowResetToDraftButton,
  getHrFiscalizationNumber,
  hrFiscalUserDomain,
  hrInvoiceReference,
  hrSendAddendumValues,
} from './lib/fiscalization';

export type {
  HrSequenceFormatInput,
  HrSequenceFormatResult,
  HrSequenceFormatValues,
  HrSequenceJournalRef,
  HrSequenceResetInput,
} from './lib/sequence';
export {
  HR_SEQUENCE_FORMAT,
  HR_SEQUENCE_PATTERN,
  deduceHrSequenceNumberReset,
  getHrSequenceFormatParam,
} from './lib/sequence';

export type { HrPaymentAmounts } from './lib/payment';
export {
  computeHrPaymentUnreported,
  hrPaymentUnreportedSearchMatches,
  isHrPaymentUnreportedSearchOperatorSupported,
  roundHalfAwayFromZero,
} from './lib/payment';

export type { HrBillingReferenceInput, HrInvoiceConstraintsInput } from './lib/ubl-hr-document';
export {
  HR_COPY_INDICATOR,
  HR_CUSTOMIZATION_ID,
  HR_EXTENSION_NAMESPACE,
  exportHrInvoiceFilename,
  getHrDocumentNsmap,
  getHrDocumentTemplate,
  hrBillingReference,
  hrCreditNoteTypeCode,
  hrDocumentId,
  hrExtensionTemplate,
  hrInvoiceConstraints,
  hrInvoiceTypeCode,
  hrProfileId,
  splitHrIssueDateTime,
} from './lib/ubl-hr-document';

export type {
  HrCommercialPartnerRef,
  HrEndpointId,
  HrPartyRef,
  HrSellerContactInput,
} from './lib/ubl-hr-party';
export {
  hrPartyEndpointId,
  hrPartyIdentification,
  hrSellerContact,
  stripHrVatChars,
} from './lib/ubl-hr-party';

export type {
  HrKpdRecordRef,
  HrTaxCategoryGroupingKey,
  HrTaxCategoryRef,
  HrTaxDataRef,
  HrTaxRef,
} from './lib/ubl-hr-extension';
export {
  addHrExtensionNode,
  hrKpdClassificationCode,
  hrLineItemTaxCategoryNode,
  hrTaxCategoryGroupingKey,
  hrTaxCategoryNode,
} from './lib/ubl-hr-extension';

export type {
  HrImportValues,
  HrProfileValues,
  HrRejectionReference,
  HrRejectionReferenceValues,
} from './lib/import-hr';
export {
  HR_EDI_BUILDER,
  collectHrImportValues,
  getHrImportFileType,
  hrTaxExigibility,
  parseHrProfileId,
  retrieveHrRejectionReference,
} from './lib/import-hr';

export type {
  HrConstraintError,
  HrMojeracunCompanyInput,
  HrMojeracunMoveInput,
  HrMoveConstraintInput,
  HrMoveSendData,
  HrPostFiscalUserInput,
  HrSendLine,
  HrSendTax,
} from './lib/send';
export {
  hrDefaultInvoiceEdiFormat,
  hrMojeracunApplicableToCompany,
  hrMojeracunApplicableToMove,
  hrMoveConstraintError,
  hrMovesFailedFileGeneration,
  hrPostFiscalUserId,
} from './lib/send';

export type {
  MerConnectionMode,
  MerCredentials,
  MerDocumentLimit,
  MerEndpointType,
  MerInboxDocument,
  MerInboxParseResult,
} from './lib/mer-api';
export {
  MER_ENDPOINTS,
  MER_SERVER_URLS,
  buildMerCallParams,
  filterNewMerDocuments,
  limitMerDocuments,
  merEndpoint,
  merServerUrl,
  parseMerInboxResponse,
  sliceMerDocuments,
} from './lib/mer-api';

export type {
  MerDocumentStatusResponse,
  MerFiscalMessage,
  MerFiscalResponse,
  MerPaymentPlan,
  MerPaymentPlanInput,
} from './lib/mer-status';
export { merPaymentReportPlan, merStatusWriteValues } from './lib/mer-status';

export type {
  MerConnectionState,
  MerConnectionStateInput,
  MerPostDecision,
  MerRejectAction,
} from './lib/mer-company';
export {
  canActivateMojeracun,
  computeMerConnectionState,
  isMerJournal,
  merPostDecision,
  merPurchaseJournalError,
  merRejectAction,
  merRejectWizardMoveId,
  shouldSearchMerPurchaseJournal,
} from './lib/mer-company';
