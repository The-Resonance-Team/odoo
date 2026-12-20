/**
 * Public Bolivia localization entry point: chart data, chart-template
 * defaults, tax report structure and the pure decisions Odoo derives from
 * them. Implementation is private under lib/ (packages/README.md).
 */
export {
  BO_ACCOUNTS,
  BO_COUNTS,
  BO_FISCAL_POSITIONS,
  BO_PROVENANCE,
  BO_TAG_NAMES,
  BO_TAXES,
  BO_TAX_GROUPS,
} from './lib/bundle';
export type {
  BoAccountBundleRow,
  BoBundleCounts,
  BoFiscalPositionBundleRow,
  BoProvenance,
  BoRepartitionBundleRow,
  BoTaxBundleRow,
  BoTaxGroupBundleRow,
  BoTranslatedText,
} from './lib/bundle';

export { boChartTemplateDefaults } from './lib/template-defaults';
export type {
  BoChartTemplateDefaults,
  BoTemplateDefaultValue,
  BoTemplateFieldValues,
  BoTemplateRefModel,
} from './lib/template-defaults';

export { BoTemplateError } from './lib/errors';
export type { BoTemplateErrorCode } from './lib/errors';

export {
  BO_CODE_DIGITS,
  boAccountCodeFamily,
  boMatchesAccountCodeFamily,
  padBoAccountCode,
} from './lib/codes';

export { boTaxAccountClosure, boTemplateAccountClosure } from './lib/closure';

export {
  assertBoDefaultTaxTypes,
  boExpectedTaxGroupXmlid,
  boTaxPriceInclude,
  boUseInTaxClosing,
  internalGroupOf,
} from './lib/decisions';
export type { BoCompanyPriceInclude } from './lib/decisions';

export {
  BO_REPORT_COUNTS,
  BO_REPORT_PROVENANCE,
  BO_TAX_REPORT,
  computeBoReportLineLevel,
} from './lib/report';
export type {
  BoReportColumn,
  BoReportCounts,
  BoReportExpression,
  BoReportFoldability,
  BoReportLine,
  BoReportProvenance,
  BoReportReferences,
  BoTaxReport,
} from './lib/report';
