/**
 * Public United Arab Emirates localization entry point: chart/tax bundle,
 * template defaults, emirate selection, invoice report decisions and the
 * VAT201 report structure. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  AE_ACCOUNTS,
  AE_COUNTRY_GROUPS,
  AE_COUNTS,
  AE_DEPRECIATION_MODELS,
  AE_FISCAL_POSITIONS,
  AE_PROVENANCE,
  AE_TAG_NAMES,
  AE_TAXES,
  AE_TAX_GROUPS,
} from './lib/bundle';
export type {
  AeAccountBundleRow,
  AeBundleCounts,
  AeCountryGroupBundleRow,
  AeDepreciationModelBundleRow,
  AeFiscalPositionBundleRow,
  AeRepartitionBundleRow,
  AeTaxBundleRow,
  AeTaxGroupBundleRow,
  AeTranslatedText,
} from './lib/bundle';

export { AE_DEFAULT_EMIRATE, AE_EMIRATES, aeEmirate } from './lib/emirates';
export type { AeEmirate } from './lib/emirates';

export { aeChartTemplateDefaults } from './lib/template-defaults';
export type {
  AeChartTemplateDefaults,
  AeTemplateDefaultValue,
  AeTemplateFieldValues,
  AeTemplateRefModel,
} from './lib/template-defaults';

export { AeTemplateError } from './lib/errors';
export type { AeErrorCode } from './lib/errors';

export {
  AE_INVOICE_REPORT,
  gccInvoiceTitle,
  invoiceReportName,
  isSimplifiedInvoice,
} from './lib/invoice';

export { AE_TAX_REPORT } from './lib/report';
export type {
  AeReportColumn,
  AeReportExpression,
  AeReportFoldability,
  AeReportLine,
  AeReportReferences,
  AeTaxReport,
} from './lib/report';
