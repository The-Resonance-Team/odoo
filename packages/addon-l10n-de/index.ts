/**
 * Public German localization entry point: chart/tax bundle, chart-template
 * defaults, tax report structure and the pure model rules.
 * Implementation is private under lib/ (packages/README.md).
 */
export { DE_BUNDLES, DE_PROVENANCE, DE_TEMPLATE_CODES, deTemplateBundle } from './lib/bundle';
export type {
  DeAccountBundleRow,
  DeBundleCounts,
  DeDepreciationModelBundleRow,
  DeFiscalPositionAccountMapping,
  DeFiscalPositionBundleRow,
  DeRepartitionBundleRow,
  DeTaxBundleRow,
  DeTaxGroupBundleRow,
  DeTemplateBundle,
  DeTemplateCode,
  DeTranslatedText,
} from './lib/bundle';

export {
  DE_SHARED_COMPANY_DEFAULTS,
  DE_TEMPLATE_DEFAULTS_PROVENANCE,
  deChartTemplateDefaults,
  deUtilityBankAccountTags,
} from './lib/chart-template';
export type {
  DeChartTemplateDefaults,
  DeReconcileLineDefault,
  DeReconcileModelDefault,
  DeSharedCompanyDefaults,
  DeTemplateDefaultValue,
  DeTemplateFieldValues,
  DeUtilityBankAccountTags,
} from './lib/chart-template';

export {
  DE_ACCOUNT_TAGS,
  DE_REPORT_PROVENANCE,
  DE_TAX_REPORT,
  deReportAggregatedLineCodes,
  deReportTaxTagNames,
} from './lib/report';
export type {
  DeAccountTag,
  DeReportColumn,
  DeReportExpression,
  DeReportFoldability,
  DeReportLine,
  DeReportReferences,
  DeTaxReport,
} from './lib/report';

export { withDinHeaderSpacing } from './lib/report-context';

export {
  ACCOUNT_CODE_CHANGE_ERROR,
  accountCodeChangeError,
  liquidityAccountTagCommands,
} from './lib/account';
export type { AccountCodeChange, DeTagCommand } from './lib/account';

export {
  accountingDateSource,
  deliveryDateOnPost,
  invoiceCurrencyRateDate,
  isSaleDocument,
  showDeliveryDate,
  showTaxableSupplyDate,
} from './lib/account-move';
export type { DeMoveDates } from './lib/account-move';

export {
  canChangeFiscalCountry,
  forceRestrictiveAuditTrail,
  getL10nDeStnrNational,
  restrictiveAuditTrailError,
} from './lib/company';
export type {
  DeStnrNationalError,
  DeStnrNationalResult,
  FiscalCountryChange,
  FiscalCountryChangeError,
} from './lib/company';

export {
  DATEV_CODE_MAX_LENGTH,
  PRODUCT_ACCOUNT_SEARCH_LIMIT,
  datevCodeFits,
  needsProductAccountFallback,
  productAccountSearchDomain,
} from './lib/datev';
export type { DeProductAccountCandidate } from './lib/datev';

export {
  DE_STNR_REGIONS,
  DeStnrError,
  compactDeStnr,
  deStnrRegions,
  isDeStnrValid,
  toDeCountryNumber,
  validateDeStnr,
} from './lib/stnr';
export type { DeStnrErrorCode } from './lib/stnr';
