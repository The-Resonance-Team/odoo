/**
 * Public Uganda localization entry point: chart/tax bundle, template defaults
 * and tax report structure as pure data. Implementation is private under lib/
 * (packages/README.md); there is no ORM loader in this package.
 */
export {
  UG_ACCOUNTS,
  UG_COUNTS,
  UG_FISCAL_POSITIONS,
  UG_PROVENANCE,
  UG_TAXES,
  UG_TAX_GROUPS,
  UG_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  UgAccountBundleRow,
  UgBundleCounts,
  UgFiscalPositionBundleRow,
  UgRepartitionBundleRow,
  UgTaxBundleRow,
  UgTaxGroupBundleRow,
  UgTranslatedText,
} from './lib/bundle';
export { ugChartTemplateDefaults, UgTemplateTargetError } from './lib/template-defaults';
export type {
  UgChartTemplateDefaults,
  UgTemplateDefaultValue,
  UgTemplateFieldValues,
  UgTemplateRefModel,
} from './lib/template-defaults';
export { UG_CODE_DIGITS, ugAccountCode } from './lib/account-code';
export { ugTaxAccountClosure } from './lib/closure';
export { ugFiscalPositionTaxMap } from './lib/tax-map';
export {
  flattenUgReportLines,
  UG_REPORT_COUNTS,
  UG_REPORT_PROVENANCE,
  UG_TAX_REPORTS,
} from './lib/report';
export type {
  UgReport,
  UgReportColumn,
  UgReportCounts,
  UgReportExpression,
  UgReportLine,
  UgReportReferences,
} from './lib/report';
