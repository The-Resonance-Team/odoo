/**
 * Public Laos localization entry point: the chart/tax bundle, the VAT return
 * structure and the chart-template defaults as pure data.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  LA_ACCOUNTS,
  LA_COUNTS,
  LA_DEPRECIATION_MODELS,
  LA_FISCAL_POSITIONS,
  LA_PROVENANCE,
  LA_TAG_NAMES,
  LA_TAXES,
  LA_TAX_GROUPS,
} from './lib/bundle';
export type {
  LaAccountBundleRow,
  LaBundleCounts,
  LaBundleProvenance,
  LaDepreciationModelBundleRow,
  LaFiscalPositionBundleRow,
  LaRepartitionBundleRow,
  LaTaxBundleRow,
  LaTaxGroupBundleRow,
  LaTranslatedText,
} from './lib/bundle';
export { LA_TAX_REPORT } from './lib/report';
export type {
  LaReportColumn,
  LaReportExpression,
  LaReportFoldability,
  LaReportLine,
  LaReportReferences,
  LaTaxReport,
} from './lib/report';
export { laAccountParentXmlid, laChartTemplateDefaults } from './lib/template-defaults';
export type {
  LaChartTemplateDefaults,
  LaTemplateDefaultValue,
  LaTemplateFieldValues,
  LaTemplateRefModel,
} from './lib/template-defaults';
