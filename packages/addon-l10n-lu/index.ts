/**
 * Public Luxembourg localization entry point: the pinned chart/tax bundle,
 * the tax report structure, chart-template defaults and reconcile decisions.
 * Implementation is private under lib/ (packages/README.md).
 *
 * ORM loading, views, reports, menus, demo data, migrations and the i18n .po
 * files of l10n_lu are out of scope; see docs/diff/l10n-lu.md.
 */
export {
  LU_ACCOUNTS,
  LU_ACCOUNT_TAGS,
  LU_COUNTS,
  LU_FISCAL_POSITIONS,
  LU_PROVENANCE,
  LU_TAXES,
  LU_TAX_GROUPS,
  LU_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  LuAccountBundleRow,
  LuAccountTagBundleRow,
  LuBundleCounts,
  LuFiscalPositionBundleRow,
  LuProvenance,
  LuRepartitionBundleRow,
  LuTaxBundleRow,
  LuTaxGroupBundleRow,
  LuTranslatedText,
} from './lib/bundle';

export {
  LU_REPORT_COUNTS,
  LU_REPORT_LINE_CODES,
  LU_REPORT_PROVENANCE,
  LU_REPORT_TAG_NAMES,
  LU_TAX_REPORTS,
} from './lib/report';
export type {
  LuReport,
  LuReportColumn,
  LuReportCounts,
  LuReportExpression,
  LuReportFoldability,
  LuReportLine,
  LuReportProvenance,
  LuReportReferences,
} from './lib/report';

export { LU_CODE_DIGITS, luAccountCode, luChartTemplateDefaults } from './lib/template-defaults';
export type {
  LuChartTemplateDefaults,
  LuTemplateDefaultValue,
  LuTemplateFieldValues,
  LuTemplateRefModel,
} from './lib/template-defaults';
export { LuTemplateError } from './lib/errors';
export type { LuTemplateErrorCode } from './lib/errors';

export {
  LU_BANK_FEES_RECO_CRITERIA,
  LU_CASH_DISCOUNT_RECONCILE_MODEL,
  luBankFeesRecoAccount,
  matchesLuBankFeesRecoAccount,
} from './lib/reconcile';
export type {
  LuRecoAccount,
  LuReconcileLineDefaults,
  LuReconcileModelDefaults,
} from './lib/reconcile';
