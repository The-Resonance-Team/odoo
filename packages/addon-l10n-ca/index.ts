/**
 * Public Canada localization entry point: chart/tax bundle, chart-template
 * defaults, fiscal-position decisions, PST display decisions and the tax
 * report structure. Implementation is private under lib/ (packages/README.md).
 */
export {
  CA_ACCOUNTS,
  CA_COUNTS,
  CA_DEPRECIATION_MODELS,
  CA_FISCAL_POSITIONS,
  CA_PROVENANCE,
  CA_TAXES,
  CA_TAX_GROUPS,
} from './lib/bundle';
export type {
  CaAccountBundleRow,
  CaBundleCounts,
  CaBundleProvenance,
  CaDepreciationModelBundleRow,
  CaFiscalPositionAccountMapping,
  CaFiscalPositionBundleRow,
  CaRepartitionBundleRow,
  CaTaxBundleRow,
  CaTaxGroupBundleRow,
  CaTranslatedText,
} from './lib/bundle';

export {
  CA_DOMESTIC_FISCAL_POSITIONS,
  CA_INTERNATIONAL_FISCAL_POSITION_XMLID,
  CA_PROVINCES,
  CA_PROVINCE_CODES,
  caProvince,
  caProvinceOfStateXmlid,
} from './lib/provinces';
export type { CaProvince, CaProvinceCode } from './lib/provinces';

export {
  CA_FEDERAL_DEFAULT_TAXES,
  CA_PROVINCE_DEFAULT_TAXES,
  caCashDifferenceExpenseDescription,
  caChartTemplateDefaults,
  caDefaultTaxesForState,
  caFiscalPositionSequenceForState,
} from './lib/template-defaults';
export type {
  CaChartTemplateDefaults,
  CaDefaultTaxes,
  CaTemplateDefaultValue,
  CaTemplateFieldValues,
  CaTemplateRefModel,
} from './lib/template-defaults';

export {
  applyFiscalPositionSequenceUpdates,
  domesticFiscalPosition,
  localFiscalPositionSequenceUpdates,
} from './lib/fiscal-position';
export type {
  CaCompanyFiscalPositionState,
  CaDomesticFiscalPositionArgs,
  CaFiscalPositionLike,
  CaFiscalPositionSequenceUpdate,
} from './lib/fiscal-position';

export {
  CA_REPORT_COUNTS,
  CA_REPORT_PROVENANCE,
  CA_TAX_REPORTS,
  caAggregationLineCodes,
  caReport,
  caReportLines,
  caTaxTagNames,
} from './lib/report';
export type {
  CaReportColumn,
  CaReportCounts,
  CaReportExpression,
  CaReportLine,
  CaReportProvenance,
  CaTaxReport,
} from './lib/report';

export {
  pstLabel,
  showPstCompanyField,
  showPstInExternalLayout,
  showPstOnInvoice,
  showPstPartnerField,
} from './lib/display';
export type { CaPstLabel } from './lib/display';

export {
  CA_BN_PROGRAM_IDENTIFIERS,
  formatCaBusinessNumber,
  isCaBusinessNumberValid,
  validateCaBusinessNumber,
} from './lib/business-number';
export type { CaBusinessNumberError, CaBusinessNumberResult } from './lib/business-number';
