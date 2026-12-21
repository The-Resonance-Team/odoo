/**
 * Public Mongolia localization entry point: the chart/tax bundle, the
 * chart-template defaults and the VAT repayment report structure.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  MN_ACCOUNTS,
  MN_ACCOUNT_BY_XMLID,
  MN_ACCOUNT_TAGS,
  MN_ACCOUNT_TAG_BY_XMLID,
  MN_COUNTRY_CODE,
  MN_COUNTS,
  MN_DEMO_COMPANY,
  MN_FISCAL_POSITIONS,
  MN_FISCAL_POSITION_BY_XMLID,
  MN_PROVENANCE,
  MN_TAXES,
  MN_TAX_BY_XMLID,
  MN_TAX_GROUPS,
  MN_TAX_GROUP_BY_XMLID,
  MN_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  MnAccountBundleRow,
  MnAccountTagBundleRow,
  MnBundleCounts,
  MnBundleProvenance,
  MnDemoCompany,
  MnFiscalPositionBundleRow,
  MnRepartitionBundleRow,
  MnTaxBundleRow,
  MnTaxGroupBundleRow,
  MnTranslatedText,
} from './lib/bundle';

export { MN_CODE_DIGITS, mnAccountCode, padMnAccountCode } from './lib/account-code';

export { mnChartTemplateDefaults } from './lib/template-defaults';
export type {
  MnChartTemplateDefaults,
  MnTemplateDefaultValue,
  MnTemplateFieldValues,
  MnTemplateRefModel,
} from './lib/template-defaults';

export { MnBundleError } from './lib/errors';
export type { MnBundleErrorCode } from './lib/errors';

export {
  MN_VAT_REPORT,
  MN_VAT_REPORT_LINE_BY_CODE,
  MN_VAT_REPORT_TAG_NAMES,
} from './lib/tax-report';
export type {
  MnReportColumn,
  MnReportExpression,
  MnReportFoldability,
  MnReportLine,
  MnReportReferences,
  MnVatReport,
} from './lib/tax-report';
