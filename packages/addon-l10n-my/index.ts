/**
 * Public Malaysia localization entry point: pure chart-template defaults,
 * SST-02 report structure and partner classification.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  MY_ACCOUNTS,
  MY_ACCOUNT_TAGS,
  MY_COUNTS,
  MY_DEPRECIATION_MODELS,
  MY_FISCAL_POSITIONS,
  MY_PROVENANCE,
  MY_TAG_NAMES,
  MY_TAXES,
  MY_TAX_GROUPS,
  myAccount,
  myTax,
} from './lib/bundle';
export type {
  MyAccountBundleRow,
  MyAccountTagBundleRow,
  MyBundleCounts,
  MyDepreciationModelBundleRow,
  MyFiscalPositionBundleRow,
  MyRepartitionBundleRow,
  MyTaxBundleRow,
  MyTaxGroupBundleRow,
  MyTranslatedText,
} from './lib/bundle';
export { MyDataError } from './lib/errors';
export type { MyErrorCode } from './lib/errors';
export { companiesToReloadMyTaxes } from './lib/migration';
export type { MyChartCompany } from './lib/migration';
export { myComputeIsCompany } from './lib/partner';
export type { MyPartnerCompanyInput } from './lib/partner';
export {
  MY_TEMPLATE_CODE,
  myAccountParentXmlid,
  myChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  MyAccountParentDefault,
  MyChartTemplateDefaults,
  MyTemplateDefaultValue,
  MyTemplateFieldValues,
  MyTemplateRefModel,
} from './lib/template-defaults';
export { MY_TAX_REPORTS } from './lib/report';
export type {
  MyReportColumn,
  MyReportExpression,
  MyReportFoldability,
  MyReportLine,
  MyReportReferences,
  MyTaxReport,
} from './lib/report';
export {
  myReportAggregationLineCodes,
  myReportLineCodes,
  myReportTaxTagNames,
  myReportUnresolvedLineCodes,
  myReportUnresolvedTaxTagNames,
} from './lib/report-references';
