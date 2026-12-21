/**
 * Public Egypt localization entry point: chart and tax deployment data, chart
 * template defaults, ETA tax codes, tax report structure and the EDI/journal
 * onboarding decisions. Implementation is private under lib/
 * (packages/README.md).
 */
export { EG_COUNTRY_CODE, EG_FISCAL_COUNTRY_XMLID, isEgyptCountryCode } from './lib/country';
export { EgLocalizationError } from './lib/errors';
export type { EgLocalizationErrorCode } from './lib/errors';
export { EG_ETA_CODES, egEtaCodeLabel, isEgEtaCode } from './lib/eta-codes';
export type { EgEtaCode, EgEtaCodeName } from './lib/eta-codes';
export { EG_MODULE_STATES } from './lib/module-state';
export type { EgModuleState } from './lib/module-state';
export { EG_EDI_MODULES, planEgEdiActivation } from './lib/edi';
export type { EgEdiActivationPlan, EgEdiModule, EgEdiType, EgReloadAction } from './lib/edi';
export { planEgJournalOnboarding, posJournalDomain } from './lib/onboarding';
export type {
  EgDomainTerm,
  EgJournalOnboardingInput,
  EgOnboardingAction,
  EgOnboardingActionKind,
} from './lib/onboarding';

export {
  EG_ACCOUNTS,
  EG_COUNTS,
  EG_DEPRECIATION_MODELS,
  EG_FISCAL_POSITIONS,
  EG_PROVENANCE,
  EG_TAG_NAMES,
  EG_TAXES,
  EG_TAX_GROUPS,
} from './lib/bundle';
export type {
  EgAccountBundleRow,
  EgBundleCounts,
  EgDepreciationModelBundleRow,
  EgFiscalPositionBundleRow,
  EgRepartitionBundleRow,
  EgTaxBundleRow,
  EgTaxGroupBundleRow,
  EgTranslatedText,
} from './lib/bundle';

export {
  chartCompanyXmlid,
  egChartTemplateDefaults,
  egOutstandingAccounts,
} from './lib/template-defaults';
export type {
  EgChartTemplateDefaults,
  EgOutstandingAccount,
  EgTemplateDefaultValue,
  EgTemplateFieldValues,
  EgTemplateRefModel,
} from './lib/template-defaults';

export { EG_REPORT_COUNTS, EG_REPORT_PROVENANCE, EG_TAX_REPORTS } from './lib/report';
export type {
  EgReportColumn,
  EgReportExpression,
  EgReportFoldability,
  EgReportLine,
  EgReportReferences,
  EgTaxReport,
} from './lib/report';
