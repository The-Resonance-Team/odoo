/**
 * Public Sri Lanka localization entry point: chart/tax bundle, tax-report
 * structure and the pure invoice-sequence/tax-invoice decisions.
 * Implementation is private under lib/ (packages/README.md). ORM loading,
 * views, QWeb reports and the database sequence query are out of scope; see
 * docs/diff/l10n-lk.md.
 */
export {
  LK_ACCOUNTS,
  LK_ACCOUNT_TAGS,
  LK_COUNTS,
  LK_DEPRECIATION_MODELS,
  LK_FISCAL_POSITIONS,
  LK_PROVENANCE,
  LK_TAXES,
  LK_TAX_GROUPS,
} from './lib/bundle';
export type {
  LkAccountBundleRow,
  LkAccountTagBundleRow,
  LkBundleCounts,
  LkDepreciationModelBundleRow,
  LkFiscalPositionBundleRow,
  LkRepartitionBundleRow,
  LkTaxBundleRow,
  LkTaxGroupBundleRow,
  LkTranslatedText,
} from './lib/bundle';

export { LK_VAT_REPORT, LK_WHT_REPORT } from './lib/report';
export type {
  LkReportColumn,
  LkReportExpression,
  LkReportFoldability,
  LkReportLine,
  LkReportReferences,
  LkTaxReport,
} from './lib/report';

export {
  LkTemplateTargetError,
  lkAccountParentXmlid,
  lkChartTemplateDefaults,
} from './lib/template';
export type {
  LkChartTemplateDefaults,
  LkTemplateDefaultValue,
  LkTemplateFieldValues,
  LkTemplateRefModel,
} from './lib/template';

export {
  LK_MONTH_ABBR,
  LK_MONTH_BY_ABBR,
  LK_TAX_INVOICE_FORMAT,
  LK_TAX_INVOICE_MAX_LENGTH,
  LK_TAX_INVOICE_REGEX,
  checkLkSequenceLength,
  lkMoveDate,
  lkSequenceMatchesDate,
  lkSqlSeqRegex,
  lkStartingSequence,
  matchLkTaxInvoice,
  parseLkDate,
  truncateLkYear,
} from './lib/sequence';
export type { LkMoveDate, LkMoveDateInput, LkTaxInvoiceMatch } from './lib/sequence';

export {
  formatLkTaxInvoice,
  lkDeduceSequenceNumberReset,
  lkLastSequence,
  lkNextSequenceFormat,
  lkSequenceFormatParam,
} from './lib/sequence-format';
export type {
  LkLastSequenceOptions,
  LkSequenceCandidate,
  LkSequenceFormatParam,
  LkSequenceFormatValues,
  LkSequenceNumberReset,
} from './lib/sequence-format';

export { lkResequenceNames } from './lib/resequence';
export type { LkResequenceEntry, LkResequenceResult } from './lib/resequence';

export { lkIsEndOfSeqChain } from './lib/sequence-chain';
export type { LkChainSequence } from './lib/sequence-chain';

export {
  LK_COUNTRY_CODE,
  LK_TAX_GROUP_XMLIDS,
  computeLkVatRegistered,
  hasLkTaxableTaxes,
  isLkTaxInvoice,
  useLkTaxInvoiceSequence,
} from './lib/tax-invoice';
export type {
  LkSequenceUseInput,
  LkTaxGroupSet,
  LkTaxInvoiceInput,
  LkTaxLine,
} from './lib/tax-invoice';

export {
  LK_INVOICE_REPORT,
  lkAddressLayout,
  lkInvoiceReportName,
  lkInvoiceTitle,
  lkShowModeOfPayment,
  lkSupplyDateLabel,
} from './lib/invoice-report';
export type { LkAddressBody, LkAddressLayout } from './lib/invoice-report';
