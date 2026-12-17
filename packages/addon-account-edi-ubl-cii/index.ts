// Public entry point: pure ports of Odoo 20 account_edi_ubl_cii behavior
// (the UBL/CII tax categories and exemption reasons, base-line predicates and
// grouping keys, document shapes, party/address nodes, line amounts, import
// line helpers, document-sign decisions, partner routing and format
// selections, UN/ECE codes and the German tax number). Implementation lives in
// lib/ and is private (packages/README.md). The XML writers, the import
// pipeline against the ORM, the QWeb templates, the wizards and the views are
// not ported; docs/diff/account-edi-ubl-cii.md maps every method to ported,
// gap or out of scope.

export { FloatFmt, floatRepr, formatFloat } from './lib/float-fmt';

export type { CountryRef } from './lib/vat';
export { isIdentifierVoid, normalizeIdentifier, vatIsEqual } from './lib/vat';

export type {
  PartnerTaxRef,
  TaxCategoryCode,
  TaxExemptionInput,
  TaxExemptionReason,
  TaxRef,
} from './lib/tax-category';
export {
  EUROPEAN_ECONOMIC_AREA_COUNTRY_CODES,
  GST_COUNTRY_CODES,
  clearExemptionWhenNotRequired,
  computeRequiresExemptionReason,
  getTaxCategoryCode,
  getTaxExemptionReason,
} from './lib/tax-category';
export { TAX_EXEMPTION_MAPPING } from './lib/tax-exemption-mapping';

export type {
  ConstraintDict,
  ConstraintValue,
  FlattenConstraintsConfig,
  InvoiceConstraints,
  InvoiceLineConstraintRef,
  RequiredFieldsCheck,
} from './lib/constraints';
export {
  checkRequiredFields,
  flattenMultilevelConstraints,
  invoiceConstraintsCommon,
} from './lib/constraints';

export type { BaseLineRef, TaxDataRef } from './lib/base-line-tax';
export {
  isCashRoundingBaseLine,
  isEarlyPaymentBaseLine,
  isExciseTax,
  isGlobalDiscountBaseLine,
  isRecyclingContributionTax,
  isReverseChargeTax,
} from './lib/base-line-tax';

export type {
  PriceUnitBaseLine,
  SpecialLineKind,
  TaxCategoryGroupingContext,
  TaxCategoryGroupingKey,
  TaxTotalGroupingKey,
  UblBuilderFamily,
} from './lib/ubl-base-lines';
export {
  ublDefaultAllowanceChargeEarlyPaymentGroupingKey,
  ublDefaultAllowanceChargeGlobalDiscountGroupingKey,
  ublDefaultBaseLineItemClassifiedTaxCategoryGroupingKey,
  ublDefaultPayableAmountTaxWithholdingGroupingKey,
  ublDefaultTaxCategoryGroupingKey,
  ublDefaultTaxSubtotalGroupingKey,
  ublDefaultTaxSubtotalTaxCategoryGroupingKey,
  ublDefaultTaxTotalGroupingKey,
  ublShouldExportAsLine,
  ublTurnBaseLinesPriceUnitAsAlwaysPositive,
} from './lib/ubl-base-lines';

export type { CiiGroupingContext, CiiTaxGroupingKey } from './lib/cii-base-lines';
export {
  ciiExtractCashRoundingLines,
  ciiExtractEarlyPayDiscountLines,
  ciiGetDefaultApplicableTradeTaxGroupingKey,
  ciiGetDefaultTaxGroupingKey,
  ciiIsVatVoid,
} from './lib/cii-base-lines';

export type { CurrencyIdentity, CurrencyValues, CurrencyValuesInput } from './lib/currency-vals';
export { computeCurrencyVals } from './lib/currency-vals';

export type { PartyTaxSchemeInput } from './lib/format-overrides';
export { needPartyTaxSchemeNodes, sgTaxCategoryGroupingKey } from './lib/format-overrides';

export type {
  DocumentType,
  DocumentTypeTags,
  DocumentTypeValues,
  UblDocumentTemplate,
} from './lib/document';
export {
  defineDocumentType,
  getCiiDocumentNsmap,
  getDocumentTemplate,
  getDocumentType,
  getDocumentTypeFromMoveType,
  getTagsForDocumentType,
  getUbl20DocumentNsmap,
  getUblDocumentNsmap,
  invoiceLineItemNodeRequireDescription,
  isDocument,
  isDocumentAllowanceCharge,
} from './lib/document';

export type {
  DocumentTypeCodeVals,
  NeedUblCiiXmlInput,
  UblStandaloneAttachmentInput,
} from './lib/document-send';
export {
  getDocumentTypeCodeVals,
  getInvoicingPeriod,
  getScheduledDeliveryTime,
  needUblCiiXml,
  needsUblPostprocessing,
  shouldAttachUblXmlStandalone,
} from './lib/document-send';

export type { ImportFileDescriptor, UblCiiImportFileType } from './lib/import-file-type';
export { classifyUblCiiImportFileType } from './lib/import-file-type';

export type {
  EcosioSchematrons,
  ExportFilenameInput,
  PeppolCustomizationFormat,
  PeppolProcessType,
  RoutingIdentifierRef,
  UblCiiExportFormat,
} from './lib/filenames';
export {
  CHORUS_PRO_SIRET,
  canExportSelfbilling,
  ciiEcosioSchematrons,
  exportInvoiceFilename,
  getCustomizationId,
  isCustomerBehindChorusPro,
} from './lib/filenames';

export type {
  AddressRef,
  NodeValue,
  PartyRef,
  PartnerBankRef,
  XmlNode,
  XmlNodeValue,
} from './lib/address';
export {
  getAddressNode,
  getFinancialAccountNode,
  getPartnerAddressNode,
  getPartyNode,
  getPintPartnerAddressNode,
} from './lib/address';

export type { AddressTexts, TruncatedAddressTexts } from './lib/truncation';
export {
  truncateEn16931Address,
  truncateEn16931AllowanceChargeReason,
  truncateEn16931ItemName,
  truncateEn16931Notes,
} from './lib/truncation';

export type {
  CurrencyRef,
  DiscountNodeInput,
  DocumentLineTotal,
  DocumentLineTotalInput,
  FixedTaxAmount,
  FixedTaxNodeInput,
  GrossSubtotalInput,
  GrossSubtotalResult,
  RecyclingContributionTaxAmount,
} from './lib/line-amounts';
export {
  computeDocumentLineTotal,
  computeGrossSubtotalAndDiscount,
  getLineDiscountAllowanceChargeNode,
  getLineFixedTaxAllowanceChargeNodes,
} from './lib/line-amounts';

export type {
  AllowanceChargeNodeText,
  BankPartnerRole,
  Charge,
  EmbeddedAttachment,
  EmbeddedAttachmentInput,
  LineAmounts,
  LineVals,
  LineValsTuple,
  RebateInput,
  RoundingAmountInput,
  RoundingAmounts,
} from './lib/import-line';
export {
  SUPPORTED_FILE_TYPES,
  computeRoundingAmounts,
  fixLinePriceUnitQuantityDiscount,
  getBasisQty,
  getImportDescription,
  getLineLabel,
  getLineValsList,
  importPartnerBankPartnerRole,
  needVehicleId,
  prepareEmbeddedAttachment,
  retrieveChargeAllowanceVals,
  retrieveRebateVal,
} from './lib/import-line';

export type {
  CiiAmountSignInput,
  ImportAmountSign,
  UblAmountSignInput,
} from './lib/import-amount-sign';
export {
  getCiiImportDocumentAmountSign,
  getUblImportDocumentAmountSign,
} from './lib/import-amount-sign';

export type {
  CustomerSearchCriteria,
  EdiBuilderFormat,
  SuggestedFormatInput,
  UblCiiFormatInfo,
  UblCiiFormatsInfo,
} from './lib/partner';
export {
  DEFAULT_UBL_CII_FORMATS_INFO,
  PEPPOL_DEFAULT_COUNTRIES,
  getEdiBuilderFormat,
  getPeppolEdiFormat,
  getPeppolFormats,
  getSuggestedPeppolEdiFormat,
  getSuggestedUblCiiEdiFormat,
  getUblCiiEdiFormat,
  getUblCiiFormats,
  getUblCiiFormatsByCountry,
  isUblFormat,
  retrieveCustomerFromRoutingIdentifier,
} from './lib/partner';

export type {
  InverseRoutingIdentifier,
  PeppolEndpointInput,
  PeppolEndpointResult,
} from './lib/routing';
export {
  cleanPeppolRoutingEndpoint,
  computeAvailableRoutingSchemes,
  computeRoutingIdentifier,
  inverseRoutingIdentifier,
} from './lib/routing';

export type { UneceCodeVals } from './lib/uom';
export {
  UNECE_CODE_SUPPORTED_COUNTRY_CODES,
  isUneceCodeSupported,
  sanitizeUneceCodeVals,
} from './lib/uom';

export type { L10nDeStnrInput } from './lib/company';
export { getL10nDeStnr } from './lib/company';
