/**
 * Public Sweden localization entry point: chart/tax bundle, tax-report
 * structure, chart-template defaults and the OCR/org-number pure behavior.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  SE_ACCOUNTS,
  SE_ACCOUNT_TAGS,
  SE_CHART_VARIANTS,
  SE_COUNTS,
  SE_FISCAL_POSITIONS,
  SE_PROVENANCE,
  SE_TAXES,
  SE_TAX_GROUPS,
} from './lib/bundle';
export type {
  SeAccountBundleRow,
  SeAccountTagBundleRow,
  SeBundleCounts,
  SeChartVariant,
  SeFiscalPositionAccountMapping,
  SeFiscalPositionBundleRow,
  SeRepartitionBundleRow,
  SeTaxBundleRow,
  SeTaxGroupBundleRow,
  SeTranslatedText,
} from './lib/bundle';
export { SE_TAX_REPORT } from './lib/report';
export type {
  SeReportColumn,
  SeReportExpression,
  SeReportFoldability,
  SeReportLine,
  SeReportReferences,
  SeTaxReport,
} from './lib/report';
export { SeTemplateDefaultsError, seChartTemplateDefaults } from './lib/template-defaults';
export type {
  SeChartTemplateDefaults,
  SeTemplateDefaultValue,
  SeTemplateDefaultsBundle,
  SeTemplateDefaultsErrorCode,
  SeTemplateFieldValues,
  SeTemplateRefModel,
} from './lib/template-defaults';
export {
  SE_OCR_DEFAULT_LENGTH,
  SE_OCR_MIN_LENGTH,
  SE_OCR_REFERENCE_MODELS,
  SeOcrError,
  checkSeOcrLength,
  checkSeVendorPaymentReference,
  isDecimalText,
  isValidLuhn,
  luhnCheckDigit,
  luhnChecksum,
  seOcr2,
  seOcr3,
  seOcr4,
  seOcrPartnerSource,
  seOcrReference,
  seOcrReferenceForInvoice,
  seOcrReferenceForPartner,
  seVendorDefaultReferenceWarning,
  seVendorPaymentReferenceOnchange,
} from './lib/ocr';
export type {
  SeOcrErrorCode,
  SeOcrPartner,
  SeOcrReferenceModel,
  SeOcrReferenceModelOption,
  SeVendorOcrWarning,
  SeVendorPaymentReferenceInput,
} from './lib/ocr';
export { computeSeOrgNumber } from './lib/org-number';
export type { SeOrgNumberInput } from './lib/org-number';
export { SE_COUNTRY_CODE, isSeFiscalCountry } from './lib/country';
