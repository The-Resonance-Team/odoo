/**
 * Public Greek localization entry point: chart/tax bundle, template defaults,
 * VAT (ΑΦΜ) validation and the FPA tax report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  GR_ACCOUNTS,
  GR_COUNTS,
  GR_FISCAL_POSITIONS,
  GR_PROVENANCE,
  GR_TAG_NAMES,
  GR_TAXES,
  GR_TAX_GROUPS,
} from './lib/bundle';
export type {
  GrAccountBundleRow,
  GrBundleCounts,
  GrFiscalPositionBundleRow,
  GrRepartitionBundleRow,
  GrTaxBundleRow,
  GrTaxGroupBundleRow,
  GrTranslatedText,
} from './lib/bundle';
export { grChartTemplateDefaults } from './lib/template-defaults';
export type {
  GrChartTemplateDefaults,
  GrTemplateDefaultValue,
  GrTemplateFieldValues,
  GrTemplateRefModel,
} from './lib/template-defaults';
export { grTaxAccountClosure, grTaxAccountClosureXmlids } from './lib/closure';
export { GrDataError } from './lib/errors';
export type { GrDataErrorCode } from './lib/errors';
export {
  checkGrVat,
  GR_VAT_TEST_NUMBERS,
  grVatCheckDigit,
  grVatCompact,
  isValidGrVat,
  validateGrVat,
} from './lib/vat';
export { GR_TAX_REPORT, grReportLineCodes, grReportTagNames } from './lib/report';
export type {
  GrReportColumn,
  GrReportExpression,
  GrReportExpressionSource,
  GrReportFoldability,
  GrReportLine,
  GrReportReferences,
  GrTaxReport,
} from './lib/report';
