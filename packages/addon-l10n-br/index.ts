/**
 * Public Brazil localization entry point: chart data and the pure l10n_br
 * behavior (identifiers, addresses, zip ranges, fiscal positions, Pix).
 * Implementation is private under lib/ (packages/README.md).
 */

export { BR_CHART_TEMPLATE_DEFAULTS } from './lib/chart-defaults';
export type {
  BrChartTemplateDefaults,
  BrTemplateDefaultValue,
  BrTemplateFieldValues,
} from './lib/chart-defaults';

export {
  BR_ACCOUNTS,
  BR_CHART,
  BR_COUNTS,
  BR_DEPRECIATION_MODELS,
  BR_FISCAL_POSITIONS,
  BR_PROVENANCE,
  BR_TAXES,
  BR_TAX_GROUPS,
} from './lib/chart';
export type {
  BrAccountBundleRow,
  BrBundleCounts,
  BrBundleProvenance,
  BrChartBundle,
  BrDepreciationModelBundleRow,
  BrFiscalPositionBundleRow,
  BrRepartitionBundleRow,
  BrTaxBundleRow,
  BrTaxGroupBundleRow,
  BrTranslatedText,
} from './lib/chart';

export { BR_TAX_REPORTS } from './lib/tax-report';
export type {
  BrReportColumn,
  BrReportExpression,
  BrReportFoldability,
  BrReportLine,
  BrReportReferences,
  BrTaxReport,
  BrTaxReportBundle,
} from './lib/tax-report';

export {
  BR_ADDITIONAL_IDENTIFIERS_METADATA,
  BR_TIN_METADATA,
  checkBrVat,
  compactCpf,
  isValidCnpj,
  isValidCpf,
  normalizeIdentifier,
  validateIdentifier,
} from './lib/partner-identifiers';
export type {
  BrIdentifierKey,
  BrIdentifierMetadata,
  BrIdentifierValidation,
} from './lib/partner-identifiers';

export {
  citiesFieldsToFetch,
  frontendWritableFields,
  localizationUseDocuments,
  mandatoryAddressFields,
  portalAdditionalIdentifiersWhitelist,
} from './lib/address';

export {
  NORTH_NORTHEAST_MIDWEST,
  SOUTH_SOUTHEAST,
  brFiscalPositionBranch,
  fiscalPositionDomain,
  getBrFiscalPosition,
} from './lib/fiscal-position';
export type {
  BrCountry,
  BrFiscalPositionBranch,
  BrFiscalPositionCompany,
  BrFiscalPositionInput,
  BrFiscalPositionParty,
  BrFiscalPositionType,
  BrState,
} from './lib/fiscal-position';

export { ZIP_RANGE_FORMAT, checkZipRange, frontendZipRanges, zipInRanges } from './lib/zip-range';
export type { BrZipRange } from './lib/zip-range';

export { journalDisplayName } from './lib/journal';

export {
  BR_PROXY_TYPES,
  brAdditionalDataField,
  brCountryProxyKeys,
  brDisplayQrSetting,
  brEmvQrCodeName,
  brMerchantAccountInfo,
  brQrCodeErrors,
  brQrCodeGenerationParams,
  brQrCodeValsList,
  brQrErrorMessage,
  brQrVals,
  checkBrProxy,
  floatRepr,
  floatRound,
  normalizeEmail,
} from './lib/pix';
export type { BrBank, BrProxyType, BrQrErrorCheckInput, BrQrInput } from './lib/pix';

export {
  brDebitNoteDocumentType,
  brDocumentTypeForFirstProduct,
  brLastSequenceDocumentType,
  brNameInvoiceReport,
  brReversalDocumentType,
} from './lib/document-type';
