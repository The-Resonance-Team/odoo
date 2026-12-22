// Public entry point: pure ports of Odoo 20 l10n_sa_edi behavior (ZATCA
// e-invoicing for Saudi Arabia). Implementation lives in lib/ and is private
// (packages/README.md). The ORM models, HTTP client, XML signing, QWeb
// templates, views, reports and data files are not ported;
// docs/diff/l10n-sa-edi.md maps every method to ported, gap or out of scope.

export type { PartnerRef, SaTaxGroupingKey, SaTaxRef } from './lib/refs';

export {
  FOREIGN_IDENTIFICATION_SCHEME,
  TIN_LENGTH,
  additionalIdentificationFromIdentifiers,
  additionalIdentifierWrite,
  checkOrganizationUnit,
  hasVat,
  isFourDigitNumber,
  partyIdentification,
  partyIdentificationNumber,
  singleSaIdentifierError,
  tinFromVat,
} from './lib/tax-id';
export type {
  AdditionalIdentification,
  AdditionalIdentifierWrite,
  PartyIdentification,
} from './lib/tax-id';

export {
  DEFAULT_EXEMPTION_REASON_CODE,
  NO_EXEMPTION_REASON_CODES,
  REQUIRED_EXEMPTION_CODES,
  SA_EXEMPTION_REASON_CODES,
  TAX_EXEMPTION_CODES,
  TAX_ZERO_RATE_CODES,
  classifiedTaxCategories,
  computeRequiresExemptionReasonForSa,
  showExemptionReason,
  taxCategoryNode,
  zatcaTaxCategoryCode,
  zatcaTaxExemptionReason,
} from './lib/tax-category';
export type { TaxCategoryNode } from './lib/tax-category';

export {
  PAYMENT_MEANS_CODE,
  TRANSACTION_TYPES,
  adjustmentReason,
  billingReference,
  ZATCA_DOCUMENT_TYPE,
  defaultTransactionTypes,
  hasBillingReference,
  invoiceTypeCode,
  paymentMeansCode,
  paymentMeansNode,
  ublInvoiceTypeCode,
} from './lib/invoice-type';
export type {
  BillingReference,
  PaymentMeansNode,
  TransactionType,
  UblInvoiceTypeCode,
} from './lib/invoice-type';

export {
  DEFAULT_PIH,
  ZATCA_NAMESPACES,
  ZATCA_PROFILE_ID,
  ZATCA_SIGNATURE,
  additionalDocumentReferences,
  deliveryNodes,
  documentAllowanceCharge,
  invoiceTypeCodeNode,
  isDocumentAllowanceCharge,
  priceAmount,
  previousInvoiceHash,
  riyadhIssue,
  sellersItemIdentification,
  signatureRequired,
  zatcaTaxGroupingFunction,
  zatcaTotalGroupingFunction,
} from './lib/invoice-nodes';
export type {
  AdditionalDocumentReference,
  DeliveryNodes,
  DocumentAllowanceCharge,
  InvoiceTypeCodeNode,
  RiyadhIssue,
} from './lib/invoice-nodes';

export { lineTaxTotal, prepaymentLineNode, prepaymentLineTaxTotal } from './lib/prepayment';
export type {
  AggregatedTaxDetail,
  PrepaymentLineNode,
  PrepaymentTaxSubtotal,
} from './lib/prepayment';

export { allowanceTotalAmount, payableAmount, prepaidAmount } from './lib/amounts';

export {
  filterFinalInvoiceBaseLines,
  numberInvoiceLines,
  prepaymentMovesForInvoice,
} from './lib/base-lines';
export type {
  DownpaymentBaseLineRef,
  NumberedLine,
  NumberedPrepayment,
  PrepaymentMoveRef,
} from './lib/base-lines';

export { collectZatcaAlerts, exportSimplifiedAlert } from './lib/alerts';
export type { AlertLevel, AlertLineRef, AlertMoveRef, ZatcaAlert } from './lib/alerts';

export {
  L10N_SA_DOCUMENT_STATES,
  assertClearanceStatus,
  isInChain,
  postZatcaEdiPlan,
  postprocessSubmission,
  submissionErrorOutcome,
  submissionJsonErrorOutcome,
  submissionSuccessOutcome,
} from './lib/submission';
export type {
  ClearanceCheck,
  PostprocessedSubmission,
  JsonErrorOutcome,
  SubmissionErrorOutcome,
  SubmissionSuccessMessage,
  SubmissionSuccessOutcome,
  ZatcaDocumentState,
  ZatcaResponse,
  ZatcaValidationMessage,
} from './lib/submission';

export {
  ZATCA_VALIDATED_DOCUMENT_ERROR,
  buttonDraftRefusal,
  documentContentSource,
  eligibleInvoice,
  icvOnboardingPlan,
  isLegal,
  isTestDocument,
  phase2Applicable,
  prepareTaxLinesDecision,
  qrCodeAllowed,
  saEdiProductionApplicable,
  saEdiTestingApplicable,
  showResetToDraftButton,
} from './lib/document';

export {
  COMPLIANCE_FILES,
  ERROR_MESSAGE,
  JSON_DECODE_ERROR,
  MIXED_UP_CLEARANCE_REPORTING_MESSAGE,
  CSR_REQUIRED_FIELDS,
  SANDBOX_AUTH,
  UNKNOWN_CSID_ERROR,
  ZATCA_API_URLS,
  apiHeaders,
  authorizationHeader,
  badRequestError,
  chainSequenceVals,
  clearanceUrl,
  csidError,
  isSuccessfulResponse,
  joinZatcaUrl,
  prepareErrorVals,
  readyToSubmitEInvoices,
} from './lib/api';
export type { BadRequestInput, ChainSequenceVals, CsidRef, PreparedError } from './lib/api';

export {
  INVALID_OTP_MESSAGE,
  ccsidRequestError,
  complianceCountryError,
  otpDefault,
  otpValidatePlan,
  pcsidValidityError,
  productionCsidAction,
} from './lib/onboarding';
export type { OtpValidatePlan, ProductionCsidAction } from './lib/onboarding';

export {
  CERTIFICATE_TEMPLATE_OID,
  MAX_ALLOWED_CSR_VALUE_LENGTH,
  certificateTemplateName,
  csrAlternativeNames,
  csrInvoiceType,
  csrSubjectNames,
  csrVals,
  csrValueByteLength,
  validateCsrVals,
} from './lib/csr';
export type {
  CsrAttribute,
  CsrCompanyRef,
  CsrJournalRef,
  CsrParentCompanyRef,
  CsrValue,
} from './lib/csr';

export {
  COMPANY_ADDRESS_FIELD_NAMES,
  COMPANY_ADDRESS_TO_PARTNER,
  PARTNER_ADDRESS_FIELDS,
  PARTNER_COMMERCIAL_FIELDS,
  PARTNER_FRONTEND_WRITABLE_FIELDS,
  ZATCA_API_MODES,
  apiModeChangeError,
} from './lib/company';
export type { ZatcaApiMode } from './lib/company';

export {
  DEFAULT_ADDRESS_FIELD_LABELS,
  L10N_SA_COMPANY_SCHEMES,
  isCompanyAfterAddressWrite,
  validateSaAddressValues,
} from './lib/portal';
export type { AddressFieldLabels, AddressValidationResult, SaAddressValues } from './lib/portal';

export {
  REJECTED_ZATCA_DOCUMENT_DESCRIPTION,
  governmentDocumentError,
  postedPdfMovesToCheck,
  rejectedAttachmentName,
  rejectedInvoiceDeletionError,
  rejectedZatcaDocumentError,
  validatedPdfInvoiceError,
} from './lib/attachments';
export type { PdfAttachmentRef } from './lib/attachments';

export {
  EXTRA_EDI_LABELS,
  RESOURCE_FIELD_MAPPING,
  SA_EDI,
  SA_EDI_TEST,
  hasSaEdi,
  shouldPostZatca,
  zatcaExtraEdis,
} from './lib/move-send';
export type { ExtraEdiDescriptor } from './lib/move-send';

export { exportInvoiceFilename, invoiceReportFilename, reportBaseFilename } from './lib/filename';

export { addressNode, contactNode, partyNameNode, partyTaxSchemeRequired } from './lib/party';
export type { AddressNode, ContactNode } from './lib/party';
export type { ReportFilenameInput } from './lib/filename';

export { formatRiyadh, riyadhFileStamp, riyadhParts } from './lib/datetime';
export type { RiyadhDateTimeParts } from './lib/datetime';

export { buildSimplifiedPhase2Qr, encodeQrField, standardPhase2Qr } from './lib/qr';
export type { SimplifiedPhase2QrInput } from './lib/qr';
