/**
 * Public Finland localization entry point: Finnish payment references, the
 * chart/tax bundle, the VAT report structure and the chart-template defaults.
 * Implementation is private under lib/ (packages/README.md).
 */
export { FiError } from './lib/errors';
export type { FiErrorCode } from './lib/errors';

export {
  FI_INVOICE_REFERENCE_MODELS,
  computePaymentReferenceFinnish,
  computePaymentReferenceFinnishRf,
  fiInvoiceReference,
  fiInvoiceReferenceModelOnDelete,
  getFinnishCheckDigit,
  getRfCheckDigits,
  number2numeric,
} from './lib/reference';
export type {
  FiInvoiceReferenceInput,
  FiInvoiceReferenceModel,
  FiInvoiceReferenceType,
} from './lib/reference';

export {
  FI_ACCOUNTS,
  FI_ACCOUNT_TAGS,
  FI_FISCAL_POSITIONS,
  FI_TAXES,
  FI_TAX_GROUPS,
  FI_TAX_TAG_NAMES,
} from './lib/bundle';
export type {
  FiAccountBundleRow,
  FiAccountTagBundleRow,
  FiFiscalPositionBundleRow,
  FiRepartitionBundleRow,
  FiTaxBundleRow,
  FiTaxGroupBundleRow,
  FiTranslatedText,
} from './lib/bundle';

export { FI_TAX_REPORT } from './lib/report';
export type {
  FiReportColumn,
  FiReportExpression,
  FiReportFoldability,
  FiReportLine,
  FiReportReferences,
  FiTaxReport,
} from './lib/report';

export { fiChartTemplateDefaults } from './lib/template-defaults';
export type {
  FiChartTemplateDefaults,
  FiTemplateDefaultValue,
  FiTemplateFieldValues,
  FiTemplateRefModel,
} from './lib/template-defaults';

export {
  fiAccountByCode,
  fiAccountByXmlid,
  fiFiscalPositionTaxes,
  fiReportLineByCode,
  fiReportMissingTags,
  fiReportTagNames,
  fiTaxAccountClosure,
  fiTaxByXmlid,
  fiTaxesByTag,
} from './lib/chart';
