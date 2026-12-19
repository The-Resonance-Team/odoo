// Public entry point: pure ports of Odoo 20 account_peppol behavior (Peppol
// participant checks, error classification and rendering, company and journal
// decisions, registration wizard values and validations, move states and
// responses, EDI proxy message plans, sending and import decisions).
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// calls to the Peppol proxy, the ORM writes, the controllers, the views, the
// data files and the phone-number library are not ported;
// docs/diff/account-peppol.md maps every method to ported, gap or out of scope.

export type { Selection } from './lib/selections';
export {
  FR_AND_OVERSEAS_TERRITORIES,
  PEPPOL_CAN_SEND_STATES,
  PEPPOL_CLARIFICATION_LIST_IDENTIFIERS,
  PEPPOL_DEMO_EAS,
  PEPPOL_EDI_MODES,
  PEPPOL_FRENCH_PDP_EAS,
  PEPPOL_INFO_ALWAYS_ON_COUNTRIES,
  PEPPOL_LIST,
  PEPPOL_MAILING_COUNTRIES,
  PEPPOL_MOVE_STATE_SELECTION,
  PEPPOL_NOT_SENT_STATES,
  PEPPOL_PARTICIPATION_ROLES,
  PEPPOL_PROXY_STATE_SELECTION,
  PEPPOL_PROXY_TYPES,
  PEPPOL_RESPONSE_CODE_SELECTION,
  PEPPOL_RESPONSE_STATE_SELECTION,
  PEPPOL_VERIFICATION_STATES,
} from './lib/selections';

export type { MessageTemplate } from './lib/peppol-error-codes';
export {
  EBMS_EXCEPTION_MESSAGES,
  PEPPOL_ERROR_MESSAGES,
  STANDARD_EXCEPTION_ALLOWED_MESSAGES,
  STANDARD_EXCEPTION_MESSAGES,
} from './lib/peppol-error-codes';

export type {
  PeppolErrorSource,
  PeppolErrorMessage,
  PeppolErrorVals,
  RenderPeppolErrorsOptions,
  TaxCategoryRef,
} from './lib/peppol-errors';
export {
  formatList,
  formatMessageTemplate,
  formatPeppolErrorHeader,
  formatPeppolTaxCategoryError,
  formatWrongExemptedTaxes,
  getEbmsMessage,
  getExceptionMessage,
  getPeppolErrorMessage,
  getTranslationLambdaMessage,
  humanizeErrorLine,
  renderPeppolErrors,
} from './lib/peppol-errors';

export type {
  ParticipantInfo,
  ParticipantService,
  PeppolVerificationState,
  VerificationStateInput,
} from './lib/participant';
export {
  INVOICE_RESPONSE_CUSTOMISATION_ID,
  checkDocumentTypeSupport,
  checkPeppolParticipantExists,
  computePeppolVerificationState,
  computeResponseSupport,
  getAcceptedFormats,
  getLookupFormatsString,
  getSupportedDocuments,
} from './lib/participant';

export type { PhoneSanitizeResult } from './lib/phone';
export {
  PEPPOL_PHONE_ERROR,
  checkAccountPeppolPhoneNumber,
  computeAccountPeppolPhoneNumber,
  sanitizePeppolPhoneNumber,
} from './lib/phone';

export type { PeppolResetPlan } from './lib/company';
export {
  PEPPOL_MODULES_DOCUMENT_TYPES,
  checkPeppolPurchaseJournalId,
  computeAccountPeppolContactEmail,
  computePeppolCanSend,
  computePeppolParentCompanyId,
  computePeppolParticipationRole,
  computePeppolPurchaseJournalId,
  computePeppolPurchaseJournalRequired,
  computePeppolUseParentCompany,
  getActivePeppolParentCompany,
  getEinvoicingIdentifierName,
  getEinvoicingNetworkName,
  getPeppolEdiMode,
  getPeppolProxyType,
  getProxyIdentification,
  peppolIsFrenchCompany,
  peppolSupportedDocumentTypes,
  planPeppolPurchaseJournalInverse,
  resetPeppolConfigurationPlan,
} from './lib/company';

export type { CompanyInfoOnPeppol } from './lib/company-info';
export { buildCompanyInfoOnPeppol } from './lib/company-info';

export type { ParticipationRolePlan } from './lib/settings';
export { getParticipationRolePlan } from './lib/settings';

export type { PeppolStatePartner } from './lib/partner';
export {
  computeAvailablePeppolEdiFormats,
  computeAvailablePeppolSendingMethods,
  filterRoutingSchemesForEdiMode,
  selectPartnersForPeppolStateUpdate,
} from './lib/partner';

export type { OnboardingAction, PeppolJournalRef } from './lib/journal';
export {
  PEPPOL_JOURNAL_TYPE_ERROR,
  checkPeppolJournalTypeChange,
  computeShowFetchInEInvoicesButton,
  computeShowRefreshOutEInvoicesStatusButton,
  getOnboardingActionData,
} from './lib/journal';

export type {
  PeppolCanSendResponseInput,
  PeppolMailInfo,
  PeppolMailInfoInput,
  PeppolMoveStateInput,
  PeppolResetMove,
} from './lib/move';
export {
  buildPeppolMailInfo,
  buildPeppolResponsesAction,
  buildRejectionWizardAction,
  checkPeppolCancelDocuments,
  checkPeppolMoveUnlink,
  computeDisplaySendButton,
  computePeppolCanSendResponse,
  computePeppolIsSent,
  computePeppolMoveState,
  planPeppolResetDocuments,
} from './lib/move';

export type {
  ClarificationBucket,
  ClarificationMessages,
  ClarificationRef,
  ImportResponseInput,
  ResponseStatusNode,
} from './lib/peppol-response';
export {
  buildRejectionMessage,
  classifyResponseStatus,
  planPeppolImportResponse,
} from './lib/peppol-response';

export type { CanConnectVals, MandatoryFieldsInput } from './lib/registration';
export {
  SINGLE_EMAIL_RE,
  cleanPeppolEndpoint,
  computeDisplayUseParentConnectionSelection,
  computeEdiUserId,
  computeParentCompanyId,
  computePeppolCanConnectDisplay,
  computePeppolEasEndpoint,
  computePeppolIdentifier,
  computeSelectedCompanyId,
  computeSmpRegistration,
  computeUseParentConnection,
  computeUseParentConnectionSelection,
  getPeppolEasSelection,
  isBranchWithSameAddress,
  shouldRedirectToPdp,
  validateCanConnect,
  validateMandatoryFields,
} from './lib/registration';

export type { PeppolWarning, PeppolWarningsInput } from './lib/registration-warnings';
export { computePeppolWarnings } from './lib/registration-warnings';

export type { CompanyDetailsInput } from './lib/registration-details';
export {
  decodeConnectTokenPayload,
  getCompanyDetails,
  getRegistrationNotification,
} from './lib/registration-details';

export type {
  ErrorStatusPlan,
  MessageStatusUpdate,
  MessageUuidRecord,
  StatusMessageContent,
  StatusRecordKind,
  StatusRecordRef,
} from './lib/edi-user';
export {
  classifyPeppolErrorStatus,
  computeParticipantStatusPlan,
  getCanSendDomain,
  getDocumentMessageKind,
  getDocumentsForStatusPlan,
  getDuplicateMessageUuids,
  getIncomingAttachmentName,
  getMessageStatusUpdateBody,
  getPeppolFiletype,
  getPeppolProxyEndpoint,
  getPeppolProxyTypes,
  planMessagesStatus,
  removeDuplicateMessageUuids,
} from './lib/edi-user';

export type {
  ClarificationValue,
  PeppolResponsePlan,
  PeppolResponseStatus,
  ResponseMessage,
  ResponseReferenceMove,
} from './lib/peppol-send-response';
export {
  buildRejectionClarifications,
  filterResponseReferenceMoves,
  getResponseStatusString,
  planPeppolResponseMessages,
  validatePeppolResponse,
} from './lib/peppol-send-response';

export type { PeppolDocumentSource } from './lib/document-send';
export {
  PEPPOL_ATTACHMENTS_LINKED_MESSAGE,
  PEPPOL_DOCUMENT_SIZE_LIMIT,
  PEPPOL_MAIL_LAYOUT,
  getDefaultInvoiceEdiFormat,
  getDefaultSendingMethods,
  getPeppolPartnerWantPeppolMessage,
  getPeppolWhatIsPdpMessage,
  getPeppolWhatIsPeppolMessage,
  getMovesFailedFileGeneration,
  getPeppolDocumentError,
  getPeppolDocumentSource,
  getPeppolPreSendPlan,
  isPeppolApplicableToCompany,
  isPeppolApplicableToMove,
  isPeppolInfoAlwaysOnCountry,
  shouldShowPartnerWantPeppolAlert,
  shouldShowPdpAlert,
  shouldShowPeppolPartnerWarning,
  shouldShowWhatIsPeppolAlert,
} from './lib/document-send';

export type { PeppolImportJournalDecision } from './lib/invoice-import';
export {
  PEPPOL_IMPORT_ERROR_MESSAGE,
  SELF_BILLING_TYPE_CODES,
  decidePeppolImportJournal,
  getImportErrorMessage,
  getImportedMoveValues,
  getTypeCode,
  isSelfBilledTypeCode,
} from './lib/invoice-import';

export {
  addPeppolLogLines,
  getImportInvoiceLogTitle,
  getPeppolDoNotModifyRoutingIdentifierDomain,
  getPeppolFrontendWritableFields,
  resolveUblSupplier,
} from './lib/common';
