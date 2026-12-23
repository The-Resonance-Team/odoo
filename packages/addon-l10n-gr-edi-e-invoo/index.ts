/**
 * Public Greece e-invoo entry point: myDATA submission through the IAP proxy.
 * Implementation is private under lib/ (packages/README.md).
 */
export { odooDateToString, odooDatetimeToString, odooFloatRepr } from './lib/format';
export { greekVatCompact } from './lib/vat';
export {
  L10N_GR_EDI_DEFAULT_IAP_ENDPOINT,
  L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT,
  L10N_GR_EDI_IAP_ENDPOINT_PARAM,
  L10N_GR_EDI_IAP_ROUTE_PREFIX,
  L10N_GR_EDI_PROXY_TYPE,
  proxyIdentification,
  proxyRequestUrl,
  proxyUrls,
} from './lib/proxy';
export type { ProxyIdentification, ProxyUrls } from './lib/proxy';
export { ediModeForCompany, planProxyUser, proxyUserDomain } from './lib/company';
export type { DomainTerm, EdiMode, ProxyUserPlan } from './lib/company';
export {
  compareDocuments,
  draftableError,
  enableSendInvoicesOverride,
  pendingDocumentValues,
  showResetToDraftOverride,
} from './lib/documents';
export type {
  DocumentSnapshot,
  MydataDocumentState,
  MydataMoveState,
  PendingDocumentValues,
} from './lib/documents';
export {
  getPreErrorString,
  greeceToday,
  invalidIssueDateError,
  planTrySend,
} from './lib/pre-errors';
export type { IssueDateError, PreErrorEntry, TrySendMove, TrySendPlan } from './lib/pre-errors';
export {
  classifyInvoiceProxyResult,
  classifyProxyError,
  INVALID_REQUEST_MESSAGE,
  invoiceProxyRequestValues,
  planSubmission,
  providerInvoiceId,
  submissionAttachmentName,
  UNKNOWN_RESULT_MESSAGE,
} from './lib/submission';
export type {
  InvoiceProxyRequestInput,
  InvoiceProxyRequestValues,
  InvoiceProxyResultDecision,
  InvoiceProxySuccess,
  InvoiceSentValues,
  ProxyErrorDecision,
  SubmissionPlan,
} from './lib/submission';
export {
  finalPdfDocument,
  finalPdfUploadRequest,
  parentTokenFromQrUrl,
  PDF_UPLOAD_ERROR_MESSAGE,
  pdfUploadErrorMessage,
  pdfUploadOutcome,
  pdfUploadResult,
} from './lib/pdf';
export type {
  FinalPdfUploadRequest,
  PdfDocumentSnapshot,
  PdfUploadResult,
  ProviderPdfState,
} from './lib/pdf';
export {
  E_INVOO_PROVIDER_NAME,
  E_INVOO_PROVIDER_WEBSITE,
  E_INVOO_SOFTWARE_LICENSE,
  extraInvoiceReportValues,
  reportDocument,
} from './lib/report';
export type {
  BarcodeRequest,
  ExtraInvoiceReportValues,
  ReportDocumentSnapshot,
} from './lib/report';
