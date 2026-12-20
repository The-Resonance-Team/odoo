/**
 * Public Italian localization entry point: chart data, report structure and
 * the pure behavior of l10n_it models. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  IT_ACCOUNT_TAGS,
  IT_ACCOUNTS,
  IT_BUNDLE_COUNTS,
  IT_FISCAL_POSITIONS,
  IT_TAXES,
  IT_TAX_GROUPS,
} from './lib/bundle';
export type {
  ItAccountBundleRow,
  ItAccountTagBundleRow,
  ItFiscalPositionBundleRow,
  ItRepartitionBundleRow,
  ItTaxBundleRow,
  ItTaxGroupBundleRow,
  ItTranslatedText,
} from './lib/bundle';

export { IT_TAX_REPORT_DATA } from './lib/report';
export type { ItTaxReportData, ItXmlField, ItXmlRecord, ItXmlValue } from './lib/report';
export {
  IT_MONTHLY_VAT_REPORT,
  IT_REPORT_SEQUENCE_MODELS,
  expressionEngine,
  expressionFormula,
  flattenReportRecord,
  normalizeTaxTagFormula,
  reportColumns,
  reportExpressions,
  reportLineCode,
  reportLines,
  reportSequences,
  reportTaxTagNames,
  sectionReportXmlids,
  xmlEvalField,
  xmlFieldValue,
  xmlNestedRecords,
  xmlRefField,
  xmlTextField,
} from './lib/report-shape';
export type { ItReportSequence } from './lib/report-shape';

export { IT_EXEMPT_REASONS, itExemptReasonLabel } from './lib/exempt-reasons';
export type { ItExemptReason } from './lib/exempt-reasons';

export { itExonerationIssues } from './lib/exoneration';
export type {
  ItExonerationInput,
  ItExonerationIssue,
  ItExonerationIssueCode,
  ItExonerationIssueKind,
} from './lib/exoneration';

export {
  flattenItTaxHierarchy,
  itFilterKind,
  itIsSplitPayment,
  itTaxTagNames,
} from './lib/tax-behavior';
export type { ItSplitPaymentInput, ItTaxNode, ItTaxTagOptions } from './lib/tax-behavior';

export { IT_VP9_APPLIED_CARRYOVER_XMLID, itCarryoverTargetExpression } from './lib/carryover';
export type { ItCarryoverTargetInput } from './lib/carryover';

export { IT_PKCS7_MIME, itForceMainAttachment } from './lib/main-attachment';

export { itChartTemplateDefaults } from './lib/template-defaults';
export type {
  ItChartTemplateDefaults,
  ItSkippedTemplateDefault,
  ItTemplateDefaultValue,
  ItTemplateFieldValues,
  ItTemplateRefModel,
} from './lib/template-defaults';

export { ItReferenceError } from './lib/errors';
export type { ItReferenceErrorCode } from './lib/errors';
