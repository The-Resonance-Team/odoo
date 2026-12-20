/**
 * Public Morocco (l10n_ma) localization entry point: chart/tax data, chart
 * template defaults, the VAT report structure and the ICE helpers.
 * Implementation is private under lib/ (packages/README.md).
 */
export {
  MA_ACCOUNTS,
  MA_DEPRECIATION_MODELS,
  MA_FISCAL_POSITIONS,
  MA_TAG_NAMES,
  MA_TAXES,
  MA_TAX_GROUPS,
} from './lib/bundle';
export type {
  MaAccountBundleRow,
  MaDepreciationModelBundleRow,
  MaFiscalPositionAccountMapping,
  MaFiscalPositionBundleRow,
  MaRepartitionBundleRow,
  MaTaxBundleRow,
  MaTaxGroupBundleRow,
  MaTranslatedText,
} from './lib/bundle';

export { maChartTemplateDefaults, MaTemplateError } from './lib/template-defaults';
export type {
  MaChartTemplateDefaults,
  MaTemplateDefaultValue,
  MaTemplateFieldValues,
  MaTemplateRefModel,
} from './lib/template-defaults';

export { MA_TAX_REPORT } from './lib/report';
export type {
  MaReportColumn,
  MaReportExpression,
  MaReportFoldability,
  MaReportLine,
  MaReportReferences,
  MaTaxReport,
} from './lib/report';

export { companyDetailsWithIce, ICE_IDENTIFIER, MOROCCO_COUNTRY_CODE } from './lib/document-layout';

export {
  addressFormHidesIce,
  addressFormShowsIce,
  addressIceValues,
  checkoutAdditionalIdentifiersMetadata,
  ICE_WARNING,
  isMoroccoFiscalCountry,
} from './lib/portal';
export type { MaAddressIceInput, MaAddressIceValues } from './lib/portal';

export {
  MA_CHART_TEMPLATE,
  MA_PAYMENT_METHOD_DIRECTIONS,
  maOutstandingAccountAssignment,
  maPostLoadAssignments,
} from './lib/payment-methods';
export type { MaOutstandingAccountAssignment, MaPaymentDirection } from './lib/payment-methods';
