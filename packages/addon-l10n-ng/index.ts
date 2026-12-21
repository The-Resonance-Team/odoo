/**
 * Public Nigeria localization entry point: chart/tax bundle, template
 * mappings and report structure. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  NG_COUNTS,
  NG_FISCAL_POSITIONS,
  NG_PROVENANCE,
  NG_TAG_NAMES,
  NG_TAXES,
  NG_TAX_GROUPS,
  ngTaxAccountXmlids,
} from './lib/bundle';
export type {
  NgBundleCounts,
  NgFiscalPositionBundleRow,
  NgRepartitionBundleRow,
  NgTaxBundleRow,
  NgTaxGroupBundleRow,
  NgTranslatedText,
} from './lib/bundle';
export {
  NG_FISCAL_COUNTRY_XMLID,
  NG_STOCK_VALUATION_ACCOUNT_LINKS,
  NG_WITHHOLDING_ACCOUNTS,
  NgTemplateError,
  ngAccountAccount,
  ngResCompany,
  ngTemplateData,
} from './lib/template';
export type {
  NgAccountTemplateData,
  NgTemplateErrorCode,
  NgTemplateValues,
  NgWithholdingAccount,
} from './lib/template';
export {
  NG_TAX_REPORTS,
  NG_VAT_REPORT,
  NG_WITHHOLDING_VAT_REPORT,
  ngReportExpressions,
} from './lib/report';
export type {
  NgReportColumn,
  NgReportExpression,
  NgReportExpressionOrigin,
  NgReportFoldability,
  NgReportLine,
  NgReportReferences,
  NgTaxReport,
} from './lib/report';
