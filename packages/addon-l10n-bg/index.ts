/**
 * Public Bulgarian localization entry point: chart/tax bundle, tax report
 * structure, chart-template defaults and the taxable-supply-date decisions.
 * Implementation is private under lib/ (packages/README.md). ORM loading,
 * views, PDF reports and the report engine are out of scope.
 */
export {
  BG_ACCOUNTS,
  BG_FISCAL_POSITIONS,
  BG_TAG_NAMES,
  BG_TAXES,
  BG_TAX_GROUPS,
} from './lib/bundle';
export type {
  BgAccountBundleRow,
  BgFiscalPositionBundleRow,
  BgRepartitionBundleRow,
  BgTaxBundleRow,
  BgTaxGroupBundleRow,
  BgTranslatedText,
} from './lib/bundle';

export { BgError } from './lib/errors';
export type { BgErrorCode } from './lib/errors';

export { accountCodeTerms, aggregationTerms, taxTagReference } from './lib/formula';
export type { AccountCodeTerm, TaxTagReference } from './lib/formula';

export { bgChartTemplateDefaults } from './lib/template-defaults';
export type {
  BgChartTemplateDefaults,
  BgTemplateDefaultValue,
  BgTemplateFieldValues,
  BgTemplateRefModel,
} from './lib/template-defaults';

export {
  BG_TAX_REPORT,
  bgReportExpressions,
  bgReportLineCodes,
  bgReportTagNames,
} from './lib/report';
export type {
  BgReportColumn,
  BgReportExpression,
  BgReportLine,
  BgReportReferences,
  BgTaxReport,
} from './lib/report';

export { computeFoldability, computeHierarchyLevel } from './lib/report-rules';
export type { BgFoldabilityInput, BgReportFoldability } from './lib/report-rules';

export { bgFiscalPositionFor, bgFiscalPositionMatchRows } from './lib/fiscal-position';
export type {
  BgFiscalPositionIds,
  BgFiscalPositionMatchRow,
  BgFiscalPositionQuery,
} from './lib/fiscal-position';

export {
  BG_TAXABLE_SUPPLY_DATE_PLACEHOLDER,
  bgAccountingDateSource,
  bgDefaultCurrencyRateDate,
  bgInvoiceCurrencyRateDate,
  bgTaxableSupplyDatePlaceholder,
  computeBgMoveDate,
  computeBgPostingDate,
  showBgTaxableSupplyDate,
} from './lib/taxable-supply-date';
export type {
  BgAccountingDateSourceInput,
  BgCurrencyRateDateInput,
  BgDefaultCurrencyRateDateInput,
  BgMoveContext,
  BgMoveDateInput,
  BgPostingDateInput,
  BgPostingDateResult,
  BgTaxableSupplyDateVisibility,
} from './lib/taxable-supply-date';

export { verifyBgBundle } from './lib/verify';
export type { BgBundleSummary } from './lib/verify';
