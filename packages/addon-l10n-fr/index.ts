/**
 * Public France localization entry point: country/company/partner behavior,
 * chart-template defaults, FEC export decisions and the l10n_fr_account data
 * bundles. Implementation is private under lib/ (packages/README.md).
 */
export {
  EU_VAT_WITHOUT_MONACO_COUNTRY_GROUP,
  FRANCE_COUNTRY_CODES,
  FR_AND_MC_AND_DROM_COUNTRY_GROUP,
  FR_AND_MC_COUNTRY_GROUP,
  isFranceCountryCode,
  isFrenchCompanyCountry,
  isFrenchPartnerCountry,
} from './lib/countries';
export type { FrCountryGroup } from './lib/countries';

export {
  CLOSING_SEQUENCE_FIELD,
  closingSequencePlan,
  isAccountingUnalterable,
  secureSequenceValues,
} from './lib/company';
export type {
  FrClosingSequencePlanInput,
  FrCompanyAccountingState,
  FrSecureSequenceInput,
  FrSecureSequenceValues,
} from './lib/company';

export {
  BASE_IDENTIFIER_FIELDS,
  VAT_SIREN_RE,
  clearsSameVatPartner,
  frIdentifierFields,
  preferredRoutingIdentifier,
  reportFooterSiretSuffix,
  sirenFromIdentifiers,
  sirenFromVat,
  siretFromIdentifiers,
} from './lib/identifiers';
export type {
  FrPreferredRoutingInput,
  FrReportFooterInput,
  FrRoutingIdentifier,
  FrSameVatPartnerInput,
} from './lib/identifiers';

export {
  compactIdentifier,
  isValidFrenchVat,
  isValidSiren,
  isValidSiret,
  passesLuhn,
} from './lib/validation';

export {
  BANK_FEES_RECO_ACCOUNT,
  derefAccountTagsTemplate,
  frChartTemplateDefaults,
  frTemplateInheritanceChain,
  isBankFeesRecoAccount,
} from './lib/template-defaults';
export type {
  FrChartTemplateDefaults,
  FrTemplateCode,
  FrTemplateDefaultValue,
  FrTemplateFieldValues,
  FrTemplateHeader,
  FrTemplateRefModel,
  FrTranslatedText,
} from './lib/template-types';

export {
  FEC_EXPORT_TYPE_DEFAULT,
  FEC_HEADER,
  fecBaseDomain,
  fecCompanyLegalData,
  fecExportTypeAfterTestToggle,
  fecFilename,
  fecHeaderRow,
  fecInitialBalanceMerge,
  fecLockDatePlan,
} from './lib/fec';
export {
  fecDate,
  fecEcritureLib,
  fecInitialAccountLine,
  fecInitialPartnerLine,
  fecMoveLine,
} from './lib/fec-rows';
export {
  FEC_AMOUNT_OVERFLOW,
  fecBalanceAmounts,
  fecCurrencyAmount,
  fecLineAmounts,
  formatFecAmount,
  formatFecRow,
  removeTrailingNewline,
  sanitizeFecAccountLabel,
  sanitizeFecField,
  sanitizeFecPartnerName,
} from './lib/fec-format';
export type {
  FecBaseDomainInput,
  FecCompanyLegalInput,
  FecDomainTerm,
  FecExportType,
  FecFilenameInput,
  FecInitialBalanceMergeInput,
  FecLockDatePlanInput,
} from './lib/fec';
export type {
  FecInitialAccountLineInput,
  FecInitialPartnerLineInput,
  FecMoveLineInput,
} from './lib/fec-rows';

export {
  FR_ACCOUNTS,
  FR_CHART_BUNDLE,
  FR_DEPRECIATION_MODELS,
  FR_FISCAL_POSITIONS,
  FR_TAXES,
  FR_TAX_GROUPS,
} from './lib/chart-bundle';
export type {
  FrAccountBundleRow,
  FrBundleCounts,
  FrBundleText,
  FrChartBundle,
  FrDepreciationModelBundleRow,
  FrFiscalPositionBundleRow,
  FrRepartitionBundleRow,
  FrTaxBundleRow,
  FrTaxGroupBundleRow,
} from './lib/chart-bundle';

export { reportLineFoldability, reportLineHierarchyLevel } from './lib/report-rules';
export type { FrFoldabilityInput, FrHierarchyInput } from './lib/report-rules';

export { FR_TAX_REPORT, FR_TAX_REPORT_BUNDLE } from './lib/tax-report';
export type {
  FrReportColumn,
  FrReportExpression,
  FrReportFoldability,
  FrReportLine,
  FrReportReferences,
  FrReportText,
  FrTaxReport,
  FrTaxReportBundle,
} from './lib/tax-report';
