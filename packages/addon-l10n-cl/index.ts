/**
 * Public Chile localization entry point: chart/tax bundle, template
 * defaults, document decisions and F29 tax report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export { ClDataError } from './lib/errors';
export type { ClDataErrorCode } from './lib/errors';

export {
  CL_ACCOUNTS,
  CL_ACCOUNT_TAGS,
  CL_COUNTRY_CUSTOMS_CODES,
  CL_COUNTS,
  CL_CURRENCY_CODES,
  CL_DEPRECIATION_MODELS,
  CL_DOCUMENT_TYPES,
  CL_FISCAL_POSITIONS,
  CL_PROVENANCE,
  CL_TAXES,
  CL_TAX_GROUPS,
  CL_UOM_SII_CODES,
} from './lib/bundle';
export type {
  ClAccountBundleRow,
  ClAccountTagBundleRow,
  ClBundleCounts,
  ClCountryCustomsRow,
  ClCurrencyCodeRow,
  ClDepreciationModelBundleRow,
  ClDocumentTypeBundleRow,
  ClFiscalPositionBundleRow,
  ClProvenance,
  ClRepartitionBundleRow,
  ClTaxBundleRow,
  ClTaxGroupBundleRow,
  ClTranslatedText,
  ClUomSiiCodeRow,
} from './lib/bundle';

export { clChartTemplateDefaults } from './lib/template-defaults';
export type {
  ClChartTemplateDefaults,
  ClTemplateDefaultValue,
  ClTemplateFieldValues,
  ClTemplateRefModel,
} from './lib/template-defaults';

export {
  documentTypeByXmlid,
  formatDocumentNumber,
  isDocTypeElectronicTicket,
  isDocTypeExport,
  isDocTypeVendor,
  SII_VAT,
} from './lib/document-types';
export { latamDocumentsDomain } from './lib/latam-documents';
export type { ClDocumentsDomainInput, ClDomainLeaf } from './lib/latam-documents';
export { documentNumberNumericError, documentTypePostError } from './lib/document-checks';
export type {
  ClDocumentCheck,
  ClDocumentCheckCode,
  ClDocumentNumberInput,
  ClPostCheckInput,
} from './lib/document-checks';

export {
  displayTaxTotalsInCompanyCurrency,
  formattedSequence,
  includeSii,
  invoiceReportName,
  isManualDocumentNumber,
  moveTypesForDocumentType,
  onchangeJournalResetsDocumentType,
  siiTaxGroupIdsToExclude,
  startingSequence,
} from './lib/move';
export type {
  ClInvoiceReportInput,
  ClManualDocumentNumberInput,
  ClStartingSequenceInput,
  ClTaxGroupSummary,
} from './lib/move';

export { localizationUseDocuments } from './lib/company';
export type { ClLocalizationDocumentsInput } from './lib/company';

export {
  allAdditionalIdentifiersMetadata,
  CL_ADDITIONAL_IDENTIFIERS_METADATA,
  commercialFields,
  SII_TAXPAYER_TYPES,
  SII_TAXPAYER_TYPE_HELP,
  taxpayerTypeLabel,
} from './lib/partner';
export type { ClAdditionalIdentifierMetadata, ClSelectionOption } from './lib/partner';

export { compactRut, formatDottedVatCl, isValidRut, rutCheckDigit, validateRut } from './lib/rut';
export type { RutValidation } from './lib/rut';

export { CL_TAX_REPORT, hierarchyLevels, reportTagReferences } from './lib/report';
export type { ClReportColumn, ClReportExpression, ClReportLine, ClTaxReport } from './lib/report';
