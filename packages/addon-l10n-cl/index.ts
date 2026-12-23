/**
 * Public Chile localization entry point: pure ports of Odoo 20 l10n_cl
 * behavior plus its chart, tax, document-type, report and catalog data.
 * Implementation is private under lib/ (packages/README.md); the ORM loading,
 * views and reports are out of scope and recorded in docs/diff/l10n-cl.md.
 */
export type { ClTranslatedText } from './lib/i18n';

export {
  CL_ACCOUNT_BY_XMLID,
  CL_ACCOUNTS,
  CL_CHART_COUNTS,
  CL_CHART_PROVENANCE,
  CL_DEPRECIATION_MODELS,
  CL_FISCAL_POSITION_BY_XMLID,
  CL_FISCAL_POSITIONS,
  CL_TAG_BY_XMLID,
  CL_TAG_NAMES,
  CL_TAGS,
  CL_TAX_BY_XMLID,
  CL_TAX_GROUP_BY_XMLID,
  CL_TAX_GROUPS,
  CL_TAXES,
  clTaxGroupId,
  taxesWithSiiCode,
} from './lib/chart';
export type {
  ClAccountBundleRow,
  ClChartBundleCounts,
  ClDepreciationModelBundleRow,
  ClFiscalPositionBundleRow,
  ClRepartitionBundleRow,
  ClTagBundleRow,
  ClTaxBundleRow,
  ClTaxGroupBundleRow,
} from './lib/chart';

export {
  CL_CATALOG_PROVENANCE,
  CL_COUNTRY_CUSTOMS_CODES,
  CL_CURRENCY_CODES,
  CL_EXTRA_CURRENCIES,
  CL_REFERENCE_PARTNERS,
  CL_UOM_SII_CODES,
  countryCustomsCode,
  currencySiiCode,
  uomSiiCode,
} from './lib/catalogs';
export type {
  ClCountryCustomsCode,
  ClCurrencyCode,
  ClExtraCurrency,
  ClReferencePartner,
  ClUomSiiCode,
} from './lib/catalogs';

export {
  CL_DOCUMENT_TYPES,
  CL_DOCUMENT_TYPE_PROVENANCE,
  clDocumentTypeByXmlid,
  clDocumentTypesByCode,
  formatDocumentNumber,
  isDocTypeElectronicTicket,
  isDocTypeExport,
  isDocTypeVendor,
} from './lib/document-type';
export type { ClDocumentTypeRow } from './lib/document-type';

export { localizationUseDocuments } from './lib/company';
export type { LocalizationUseDocumentsInput } from './lib/company';

export {
  checkDocumentNumberIsNumeric,
  checkDocumentTypesPost,
  formattedSequence,
  includeSii,
  invoiceReportName,
  isManualDocumentNumber,
  lastSequenceFilter,
  latamDocumentsDomain,
  SII_VAT,
  startingSequence,
} from './lib/move';
export type { Domain, DomainLeaf, LastSequenceFilter } from './lib/move';

export { getWithholdings, moveAmounts } from './lib/move-amounts';
export type {
  ClAmountLine,
  ClCurrencyInfo,
  ClGlobalDiscountAmount,
  ClGlobalDiscountLine,
  ClMoveAmountsInput,
  ClMoveAmountsValues,
  ClMoveTaxRef,
  ClSecondCurrencyAmounts,
  ClWithholdingInvoiceLine,
  ClWithholdingLine,
  ClWithholdingRow,
} from './lib/move-amounts';

export { lineAmounts, pricesAndTaxes } from './lib/move-line';
export type {
  ClLineAmountsInput,
  ClLineAmountsResult,
  ClLineAmountsValues,
  ClLineSecondCurrency,
  ClNonProductLineAmounts,
  ClPricesAndTaxesInput,
  ClPricesAndTaxesValues,
  ClTaxWithSiiCode,
} from './lib/move-line';

export {
  allAdditionalIdentifiersMetadata,
  CL_ADDITIONAL_IDENTIFIERS_METADATA,
  CL_TAXPAYER_TYPES,
  CL_TAXPAYER_TYPE_HELP,
  commercialFields,
  taxpayerType,
} from './lib/partner';
export type { ClAdditionalIdentifier, ClTaxpayerType } from './lib/partner';

export { compactRut, formatDottedVatCl, isValidRut, rutCheckDigit, validateRut } from './lib/rut';
export type { RutError, RutValidation } from './lib/rut';

export {
  CL_TAX_REPORT,
  CL_TAX_REPORT_COUNTS,
  CL_TAX_REPORT_PROVENANCE,
  clReportChildren,
  clReportLineByXmlid,
  clTaxTagReferences,
} from './lib/tax-report';
export type {
  ClReportColumn,
  ClReportExpression,
  ClReportLine,
  ClTaxReport,
  ClTaxReportCounts,
  ClTaxTagReference,
} from './lib/tax-report';

export { floatReprFloatRound, invoiceTotalsForReport } from './lib/tax-totals';

export { clChartTemplateDefaults } from './lib/template-defaults';
export type {
  ClChartTemplateDefaults,
  ClTemplateDefaultValue,
  ClTemplateFieldValues,
  ClTemplateRefModel,
} from './lib/template-defaults';
