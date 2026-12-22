// Public entry point: pure ports of Odoo 20 l10n_vn_edi_viettel behavior
// (the Viettel SInvoice e-invoicing connector), plus the EDI payload builders,
// validators and state decisions of account.move, account.move.send,
// res.company, sinvoice.symbol and the reversal wizard. Implementation lives
// in lib/ and is private (packages/README.md). The HTTP service, recordsets,
// ir.attachment handling, views and reports are not ported;
// docs/diff/l10n-vn-edi-viettel.md maps every method to ported, gap or out of
// scope.

export { formatDate, formatPhoneNumber } from './lib/sinvoice-format';

export { extractXmlFromZip, SINVOICE_MAX_FILE_SIZE } from './lib/zip-xml';
export type { SinvoiceXmlFile, XmlFromZipResult } from './lib/zip-xml';

export { credentialsCompany, isAccessTokenValid, parseTokenResponse } from './lib/token';
export type { CompanyCredentials, CredentialsCompanyInput, TokenResponseResult } from './lib/token';

export {
  computeInvoiceState,
  INVOICE_STATES,
  isInvoiceSent,
  postedInvoiceState,
  SENT_INVOICE_STATES,
  showResetToDraft,
} from './lib/state';
export type { InvoiceState } from './lib/state';

export {
  defaultInvoiceSymbol,
  planSymbolSync,
  symbolChangeError,
  symbolDisplayName,
} from './lib/symbol';
export type {
  ExistingSymbol,
  FetchedTemplate,
  SymbolCompany,
  SymbolLookup,
  SymbolRef,
  SymbolSyncPlan,
} from './lib/symbol';

export { checkInvoiceConfiguration } from './lib/configuration';
export type {
  ConfigurationCompany,
  ConfigurationPartner,
  ConfigurationSymbol,
  InvoiceConfigurationInput,
} from './lib/configuration';

export { planPaymentStatusSync, sinvoicePaymentStatus } from './lib/payment-status';
export type {
  InvoiceLookup,
  PaymentStatusAction,
  SinvoicePaymentStatus,
} from './lib/payment-status';

export {
  ADJUSTMENT_TYPES,
  prepareDefaultReversalValues,
  prepareModifyValues,
  requiresTaxApproval,
  reversalInvoiceState,
  taxApprovalError,
} from './lib/reversal';
export type { ReversalValues } from './lib/reversal';

export { codeOfTaxError, taxCodeFetchError } from './lib/tax-code';

export { generalInvoiceInfo } from './lib/invoice-json/general';
export type {
  GeneralInvoiceInfo,
  GeneralInvoiceInfoInput,
  OriginInvoice,
} from './lib/invoice-json/general';
export {
  buyerInformation,
  paymentInformation,
  sellerInformation,
} from './lib/invoice-json/parties';
export type {
  BuyerInformation,
  BuyerInformationInput,
  PartnerBank,
  PaymentInformation,
  SellerInformation,
  SellerInformationInput,
} from './lib/invoice-json/parties';
export { itemInformation } from './lib/invoice-json/items';
export type { InvoiceLineInput, ItemInformation } from './lib/invoice-json/items';
export { taxBreakdowns } from './lib/invoice-json/tax-breakdowns';
export type { TaxBreakdown, TaxBreakdownGroup } from './lib/invoice-json/tax-breakdowns';
export { generateInvoiceJson } from './lib/invoice-json/generate';
export type { InvoiceJson, InvoiceJsonInput } from './lib/invoice-json/generate';

export {
  extraEdiDefinition,
  isVnEdiApplicable,
  needsSinvoiceFile,
  planSinvoiceSend,
  shouldCreateJsonAttachment,
  shouldFetchSinvoiceFiles,
  sinvoiceFileDecision,
} from './lib/move-send';
export type { ExtraEdiDefinition, SinvoiceFileDecision, SinvoiceSendPlan } from './lib/move-send';

export {
  fieldsToDetach,
  placeholderSinvoiceAttachments,
  sinvoiceJsonFileName,
} from './lib/attachments';
export type { PlaceholderAttachment } from './lib/attachments';

export {
  fetchFilesGuard,
  pdfFileFromResponse,
  planFetchedAttachments,
  xmlFileFromZipResponse,
} from './lib/invoice-files';
export type {
  AttachmentData,
  FetchedAttachmentsPlan,
  FileResult,
  PdfAttachment,
  XmlAttachment,
} from './lib/invoice-files';

export { planInvoiceCreation, sentInvoiceValues } from './lib/send-invoice';

export {
  authTokenRequest,
  cancelInvoiceRequest,
  cancelPaymentStatusRequest,
  createInvoiceRequest,
  customFields,
  customFieldsError,
  getCustomFieldsRequest,
  getInvoiceFileRequest,
  getAllInvoiceTemplatesRequest,
  invoiceFileRetryDelayMs,
  invoiceResult,
  invoiceTemplates,
  lookupInvoiceRequest,
  shouldRetryInvoiceFile,
  SINVOICE_API_URL,
  SINVOICE_AUTH_URL,
  SINVOICE_TIMEOUT,
  sinvoiceContactError,
  updatePaymentStatusRequest,
} from './lib/sinvoice-service';
export type { SinvoiceParams, SinvoiceRequest, SinvoiceResponse } from './lib/sinvoice-service';
export type { SendInvoiceLookup, SendInvoicePlan, SentInvoiceValues } from './lib/send-invoice';
