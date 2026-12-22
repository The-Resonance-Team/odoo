/**
 * Public Poland KSeF (FA(3)) localization entry point.
 *
 * Ports the pure behavior of Odoo 20's l10n_pl_edi: FA(3) payload values and
 * the tax-tag amounts behind them, the invoice type decision, VAT/NIP helpers,
 * the KSeF QR link, the FA(3) bill importer, KSeF status and send decisions,
 * the payment block of the template, the KSeF API decisions and the bill
 * metadata window walk. Implementation stays private under lib/; the ORM,
 * HTTP, certificates and QWeb rendering are out of scope (docs/diff/l10n-pl-edi.md).
 */
export { KsefRateLimitError, KsefTimeoutError, KsefUnavailableError } from './lib/errors';

export { compactNip, splitVat, validateNip, vatCountryCode, vatNumber } from './lib/vat';
export type { SplitVat } from './lib/vat';

export { ksefInvoiceType, relatedAdvanceInvoiceNumbers } from './lib/invoice-type';
export type {
  KsefInvoiceLineInput,
  KsefInvoiceType,
  KsefInvoiceTypeInput,
  PreviousSaleInvoice,
} from './lib/invoice-type';

export {
  amountsFromTag,
  amountsFromTagInPlnCurrency,
  baseAmountOutsideCountry,
  baseAmountReverseCharge,
  baseAmountsFromTag,
  buildTaxSummary,
  directionSign,
  normalizeTagName,
  p12TaxCode,
} from './lib/tax-tags';
export type { TaggedMoveLine, TaxGroupSummary, TaxSummaryValue } from './lib/tax-tags';

export {
  SPECIAL_TRANSACTION_TAGS,
  advanceExchangeRate,
  buildCorrectionInfo,
  buildInvoiceLineValues,
  buildKsefXmlValues,
  buyerIdentification,
  deliveryDateTag,
} from './lib/fa3-values';
export type {
  BuyerIdentification,
  Fa3CorrectionInfo,
  Fa3InvoiceInput,
  Fa3InvoiceLineInput,
  Fa3InvoiceLineValue,
  Fa3XmlValues,
} from './lib/fa3-values';

export {
  PL_ADDRESS_FORMAT,
  addressFormatWithoutCountryName,
  displayAddress,
  isKsefRegisterEnabled,
  suggestedInvoiceEdiFormat,
} from './lib/company';
export type { AddressValues, DisplayAddressOptions } from './lib/company';

export { attribute, findAll, findChild, findPath, parseXml, pathText } from './lib/xml';
export type { XmlElement } from './lib/xml';

export {
  buildKsefQrLink,
  formatKsefQrDate,
  ksefQrHost,
  ksefXmlHash,
  parseKsefQrXmlValues,
} from './lib/qr';
export type { KsefQrXmlValues } from './lib/qr';

export {
  P12_TO_TAX_XML_ID,
  chooseMappedTax,
  decimalSubtract,
  isFa3KsefXml,
  parseFa3BillXml,
  partnerVatCandidates,
  taxAmountFromP12,
  taxFallbackDomain,
  taxXmlIdFromP12,
} from './lib/bill-import';
export type { DomainTerm, Fa3BillData, Fa3BillLine } from './lib/bill-import';

export {
  KSEF_DETACH_FIELDS,
  KSEF_RESET_FIELDS,
  KSEF_STATUS_MAPPING,
  ksefStatusUpdate,
  shouldResetKsefFields,
  showResetToDraft,
} from './lib/status';
export type { KsefMoveStatus, KsefStatusEntry, KsefStatusUpdate } from './lib/status';

export {
  PL_KSEF_EXTRA_EDI,
  checkMandatoryCompanyFields,
  isFutureDated,
  isKsefSendCandidate,
  isPlKsefApplicable,
  ksefAuthenticationError,
  ksefSendError,
  ksefStatusFetchWarning,
} from './lib/send';
export type { KsefAuthenticationError, KsefSendError, MandatoryFieldError } from './lib/send';

export {
  advanceInvoiceLinks,
  bankAccountDetails,
  buildPaymentBlock,
  correctionReference,
  paymentMethodCode,
  paymentTermStartEvent,
} from './lib/payment';
export type {
  Fa3BankAccount,
  Fa3BankAccountValue,
  Fa3Payment,
  Fa3PaymentBlockValue,
  Fa3TermLine,
} from './lib/payment';

export {
  KSEF_SESSION_FORM_CODE,
  findInvoiceInSession,
  httpStatusDecision,
  invoiceHashBase64,
  ksefApiHeaders,
  ksefApiUrl,
  ksefContinuationHeaders,
  ksefEndpoint,
  ksefInvoicePayload,
  requestErrorKind,
} from './lib/ksef-api';
export type {
  HttpStatusDecision,
  KsefInvoicePayloadInput,
  KsefInvoiceStatusPage,
  KsefSessionInvoice,
  RequestErrorKind,
} from './lib/ksef-api';

export {
  KSEF_METADATA_START,
  addDays,
  addMonths,
  collectInvoiceMetadata,
  downloadRetryDecision,
  formatOdooDatetime,
  metadataQuery,
  newBillNumbers,
} from './lib/metadata-window';
export type {
  DownloadRetryDecision,
  MetadataCollection,
  MetadataPage,
  MetadataQuery,
} from './lib/metadata-window';
