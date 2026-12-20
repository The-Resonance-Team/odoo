/**
 * Public Korea localization entry point: chart/tax bundle, chart-template
 * defaults, proof-of-issuance decisions, address layout and VAT report
 * structures. Implementation is private under lib/ (packages/README.md).
 */
export {
  KR_ACCOUNTS,
  KR_COUNTS,
  KR_DEPRECIATION_MODELS,
  KR_FISCAL_POSITIONS,
  KR_PROVENANCE,
  KR_TAGS,
  KR_TAXES,
  KR_TAX_GROUPS,
  KR_TAG_NAMES,
} from './lib/bundle';
export type {
  KrAccountBundleRow,
  KrBundleCounts,
  KrDepreciationModelBundleRow,
  KrFiscalPositionBundleRow,
  KrRepartitionBundleRow,
  KrTagBundleRow,
  KrTaxBundleRow,
  KrTaxGroupBundleRow,
  KrTranslatedText,
} from './lib/bundle';

export {
  KR_PARENT_ACCOUNT_XMLIDS,
  krAccountParentXmlid,
  krChartTemplateDefaults,
} from './lib/template-defaults';
export type {
  KrChartTemplateDefaults,
  KrTemplateDefaultValue,
  KrTemplateFieldValues,
  KrTemplateRefModel,
} from './lib/template-defaults';

export {
  isKrIssuanceType,
  isKrMoveIssuanceType,
  krCommercialFields,
  krIssuanceChangeNeedsTaxLockCheck,
  krIssuanceLabel,
  krMoveIssuanceType,
  L10N_KR_ISSUANCE_TYPES,
  L10N_KR_MOVE_ISSUANCE_TYPES,
} from './lib/issuance';
export type {
  KrIssuanceType,
  KrMoveIssuanceInput,
  KrMoveIssuanceType,
  KrSelectionEntry,
} from './lib/issuance';

export { formatKrAddress, KR_ADDRESS_FORMAT, KR_ADDRESS_VIEW_FIELDS } from './lib/address';
export type { KrAddressParts, KrAddressViewField } from './lib/address';

export {
  KR_GENERAL_VAT_REPORT,
  KR_REPORT_PROVENANCE,
  KR_SIMPLIFIED_VAT_REPORT,
  KR_TAX_REPORTS,
  krReportExpressions,
} from './lib/report';
export type {
  KrReportColumn,
  KrReportExpression,
  KrReportFoldability,
  KrReportLine,
  KrTaxReport,
} from './lib/report';

export {
  formatKrDomainLiteral,
  krAggregationTerms,
  krDomainFilterValues,
  krExternalFormula,
  krIssuanceTagDomain,
  krTaxTagFormula,
  parseKrDomainLiteral,
} from './lib/report-formula';
export type {
  KrAggregationTerm,
  KrDomainFilter,
  KrExternalFormula,
  KrTaxTagFormula,
} from './lib/report-formula';
