/**
 * Public Ireland localization entry point: the chart/tax/tag bundle, chart
 * template defaults, cash-tag decisions, pure tax helpers, the VAT3/VIES tax
 * report structure and IE VAT validation. Implementation is private under
 * lib/ (packages/README.md).
 */
export {
  IE_ACCOUNTS,
  IE_ACCOUNT_TAGS,
  IE_COUNTS,
  IE_FISCAL_POSITIONS,
  IE_PROVENANCE,
  IE_TAXES,
  IE_TAX_GROUPS,
  IE_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  IeAccountBundleRow,
  IeAccountTagBundleRow,
  IeBundleCounts,
  IeFiscalPositionBundleRow,
  IeRepartitionBundleRow,
  IeTaxBundleRow,
  IeTaxGroupBundleRow,
  IeTranslatedText,
} from './lib/bundle';

export { IeDataError } from './lib/errors';
export type { IeDataErrorCode } from './lib/errors';

export { ieChartTemplateDefaults } from './lib/template-defaults';
export type {
  IeChartTemplateDefaults,
  IeTemplateDefaultValue,
  IeTemplateFieldValues,
  IeTemplateRefModel,
} from './lib/template-defaults';

export {
  IE_CASH_BANK_HAND_TAG_XMLID,
  ieAccountTagByXmlid,
  liquidityAccountTagXmlids,
  postLoadCashTagTargets,
} from './lib/tags';
export type { IeCashTagTarget } from './lib/tags';

export {
  ieTaxAccountClosure,
  ieTaxAlternativeLinks,
  ieTaxesForFiscalPosition,
  ieTaxTagNames,
} from './lib/taxes';
export type { IeTaxAlternativeLink } from './lib/taxes';

export {
  IE_TAX_REPORT,
  ieReportAggregationLineCodes,
  ieReportExpression,
  ieReportLineByCode,
  ieReportTaxTagNames,
} from './lib/report';
export type {
  IeReportColumn,
  IeReportCounts,
  IeReportExpression,
  IeReportFoldability,
  IeReportHeader,
  IeReportLine,
  IeReportReferences,
  IeTaxReport,
} from './lib/report';

export {
  calcIeVatCheckDigit,
  checkIeVat,
  compactIeVat,
  convertIeVat,
  validateIeVat,
} from './lib/vat';
export type { IeVatValidation } from './lib/vat';
