/**
 * Public Ethiopia localization entry point: chart data, chart-template
 * defaults and the Tax Report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  ET_ACCOUNTS,
  ET_COUNTRY_CODE,
  ET_PROVENANCE,
  ET_TAG_NAMES,
  ET_TAXES,
  ET_TAX_GROUPS,
  etBundleCounts,
} from './lib/bundle';
export type {
  EtAccountBundleRow,
  EtBundleCounts,
  EtRepartitionBundleRow,
  EtTaxBundleRow,
  EtTaxGroupBundleRow,
} from './lib/bundle';
export { etChartTemplateDefaults } from './lib/template-defaults';
export type {
  EtChartTemplateDefaults,
  EtTemplateDefaultValue,
  EtTemplateFieldValues,
  EtTemplateRefModel,
} from './lib/template-defaults';
export { ET_TAX_REPORT } from './lib/report';
export type {
  EtReportColumn,
  EtReportExpression,
  EtReportFoldability,
  EtReportLine,
  EtReportReferences,
  EtTaxReport,
} from './lib/report';
export { EtDataError } from './lib/errors';
export type { EtDataErrorCode } from './lib/errors';
