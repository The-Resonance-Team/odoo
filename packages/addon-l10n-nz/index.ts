/**
 * Public New Zealand localization entry point: pure chart/tax data and
 * decisions from Odoo 20 l10n_nz. Implementation is private under lib/
 * (packages/README.md).
 */
export {
  NZ_ACCOUNTS,
  NZ_FISCAL_POSITIONS,
  NZ_TAXES,
  NZ_TAX_GROUPS,
  NZ_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  NzAccountBundleRow,
  NzFiscalPositionBundleRow,
  NzRepartitionBundleRow,
  NzTaxBundleRow,
  NzTaxGroupBundleRow,
} from './lib/bundle';
export { NZ_ACTIVATED_CURRENCIES } from './lib/currencies';
export type { NzActivatedCurrency } from './lib/currencies';
export { NzTemplateError } from './lib/errors';
export type { NzTemplateErrorCode } from './lib/errors';
export {
  isNzFiscalCountry,
  NZ_COUNTRY_CODE,
  NZ_INVOICE_REPORT_TEMPLATE,
  nzInvoiceReportName,
} from './lib/invoice-report';
export type { NzInvoiceReportInput } from './lib/invoice-report';
export {
  NZ_V12_EXPRESSION_XMLID,
  NZ_V12_TEMPORARY_LABEL,
  nzV12PostMigrateLabel,
  nzV12PreMigrateLabel,
} from './lib/migrations';
export type { NzExpressionIdentity } from './lib/migrations';
export { NZ_GST_REPORT } from './lib/report';
export type {
  NzGstReport,
  NzReportColumn,
  NzReportExpression,
  NzReportFoldability,
  NzReportLine,
  NzReportReferences,
} from './lib/report';
export { nzChartTemplateDefaults } from './lib/template-defaults';
export type {
  NzChartTemplateDefaults,
  NzTemplateDefaultValue,
  NzTemplateFieldValues,
  NzTemplateRefModel,
} from './lib/template-defaults';
export type { NzTranslatedText } from './lib/types';
