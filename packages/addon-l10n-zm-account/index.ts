/**
 * Public Zambia localization entry point: chart/tax/report data and the pure
 * decisions of l10n_zm_account. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  ZM_ACCOUNTS,
  ZM_COUNTS,
  ZM_FISCAL_POSITIONS,
  ZM_PROVENANCE,
  ZM_TAG_NAMES,
  ZM_TAXES,
  ZM_TAX_GROUPS,
} from './lib/bundle';
export type {
  ZmAccountBundleRow,
  ZmBundleCounts,
  ZmFiscalPositionBundleRow,
  ZmRepartitionBundleRow,
  ZmTaxBundleRow,
  ZmTaxGroupBundleRow,
  ZmTranslatedText,
} from './lib/bundle';
export { ZM_CODE_DIGITS, zmAccountCode } from './lib/account-code';
export { zmChartTemplateDefaults } from './lib/template-defaults';
export type {
  ZmChartTemplateDefaults,
  ZmTemplateDefaultValue,
  ZmTemplateFieldValues,
  ZmTemplateRefModel,
} from './lib/template-defaults';
export { ZmTemplateError } from './lib/errors';
export type { ZmTemplateErrorCode } from './lib/errors';
export { ZM_INVOICE_REPORT, zmInvoiceReportName } from './lib/invoice-report';
export { ZM_REPORT_COUNTS, ZM_REPORT_PROVENANCE, ZM_TAX_REPORT } from './lib/report';
export type {
  ZmReportColumn,
  ZmReportCounts,
  ZmReportExpression,
  ZmReportFoldability,
  ZmReportLine,
  ZmReportReferences,
  ZmTaxReport,
} from './lib/report';
