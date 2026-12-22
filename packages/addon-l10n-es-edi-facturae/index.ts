// Public entry point: pure ports of Odoo 20 l10n_es_edi_facturae behavior
// (the Facturae invoice and line payload values, tax nodes and totals, party
// and administrative-center values, import decisions, export readiness
// checks and send/reversal decisions). Implementation lives in lib/ and is
// private (packages/README.md). The QWeb templates, the XML signing, the
// import pipeline against the ORM, the HTTP clients, the data files, the
// views and the reports are not ported; docs/diff/l10n-es-edi-facturae.md
// maps every method to ported, gap or out of scope.

export { FacturaeError } from './lib/errors';
export { pythonFixed, pythonRound } from './lib/python-round';

export {
  DEFAULT_PAYMENT_MEANS,
  DEFAULT_REASON_CODE,
  EU_COUNTRY_CODES,
  PHONE_CLEAN_CHARS,
  SIGNATURE_POLICY,
  SPANISH_CREDIT_REASON_TYPE,
} from './lib/constants';

export {
  COUNTRY_CODE_MAP,
  REVERSED_COUNTRY_CODE,
  countryCodeToIso3,
  iso3ToCountryCode,
} from './lib/country-codes';

export type {
  AdministrativeCenter,
  AdministrativeCenterPartner,
  PartyName,
  PartyRef,
} from './lib/party';
export {
  administrativeCenters,
  checkLogicalOperationalPoint,
  checkPhysicalGln,
  cleanPhone,
  extractPartyName,
  issuerDescription,
  personTypeCode,
  residenceType,
} from './lib/party';

export type {
  AlertMoveInput,
  CompanyCheckInput,
  FacturaeErrorAction,
  FacturaeExportError,
  FacturaeExportErrors,
  PartnerCheckInput,
} from './lib/checks';
export {
  companyExportCheck,
  exportDataCheck,
  getFacturaeAlerts,
  partnerExportCheck,
} from './lib/checks';

export type {
  AmountPair,
  BatchAmounts,
  CorrectiveDataInput,
  FacturaeCorrectiveData,
  InvoiceIssueData,
  InvoiceIssueDataInput,
  RefundedInvoiceInput,
  TaxPeriod,
} from './lib/invoice';
export {
  formatExchangeRate,
  getBatchAmounts,
  getCorrectiveData,
  getFacturaeFilename,
  getInvoiceIssueData,
  getInvoiceIssuerType,
  getInvoicingPeriod,
  getLanguageName,
  getLegalLiterals,
  getOperationDate,
  getSignerRole,
  getTaxPeriod,
  invoiceClass,
  invoiceDocumentType,
  refundMultiplier,
  stripTags,
} from './lib/invoice';

export type {
  FacturaeCharge,
  FacturaeDiscount,
  GrossAmountTotalsInput,
  InvoiceLineInput,
  InvoiceLineValues,
  TaxNode,
  TaxNodeInput,
  TaxNodeOptions,
  TaxRecordRef,
} from './lib/totals';
export {
  getTaxNodeFromTaxData,
  getTotalGrossAmountBeforeTaxes,
  prepareInvoiceLine,
  sumInvoiceLineGrossAmounts,
} from './lib/totals';

export type {
  FacturaeInstallment,
  InstallmentsInput,
  PartnerBankInput,
  PaymentTermInput,
} from './lib/payment';
export { convertPaymentTermsToInstallments } from './lib/payment';

export { defaultPaymentMeans, defaultReasonCode } from './lib/defaults';

export type { SignatureIdentifiers } from './lib/signature';
export { buildSignatureIdentifiers } from './lib/signature';

export type {
  InvoiceTaxEntry,
  InvoiceTaxTotals,
  InvoiceTaxTotalsOptions,
  TaxGroupingKey,
} from './lib/tax-totals';
export { computeInvoiceTaxTotals } from './lib/tax-totals';

export type {
  DomainTerm,
  FixedTaxCheckInput,
  ImportLineDiscountInput,
  ImportMoveTypeResult,
  ImportedInvoiceFields,
  ImportedInvoiceFieldsInput,
  ImportedPartnerValues,
  PartyNameParts,
  ProductCodeAndName,
  TaxSearchInput,
} from './lib/import';
export {
  FACTURAE_ROOT_TAGS,
  importInvoiceFields,
  importLineDiscount,
  importMoveType,
  importPartnerFullName,
  importPartnerValues,
  importPartyTag,
  isFacturaeRootTag,
  isFixedTaxAmount,
  parseProductCodeAndName,
  taxSearchDomain,
} from './lib/import';

export type {
  EsFacturaeApplicableInput,
  ExtraEdiCheckboxes,
  FacturaeDownloadAction,
  FacturaeInvoiceRef,
  FacturaeLegalDocument,
  FacturaePlaceholderAttachment,
  FacturaePrintItem,
  FacturaeRequestInput,
  ReversalRefInput,
} from './lib/send';
export {
  defaultExtraEdis,
  downloadFacturaeAction,
  esFacturaeRequested,
  facturaeLegalDocument,
  facturaePrintItem,
  getReversalRef,
  isEsFacturaeApplicable,
  isSpanishMove,
  placeholderMailAttachment,
  shouldSetPartnerEdiFormat,
} from './lib/send';
