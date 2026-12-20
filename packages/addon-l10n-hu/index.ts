/**
 * Public Hungary localization entry point: deployment bundle, tax report
 * structure, chart-template defaults, VAT helpers and delivery-date
 * decisions. Implementation is private under lib/ (packages/README.md).
 */
export {
  HU_ACCOUNTS,
  HU_COUNTS,
  HU_FISCAL_POSITIONS,
  HU_PROVENANCE,
  HU_TAG_NAMES,
  HU_TAXES,
  HU_TAX_GROUPS,
} from './lib/bundle';
export type {
  HuAccountBundleRow,
  HuBundleCounts,
  HuFiscalPositionBundleRow,
  HuRepartitionBundleRow,
  HuTaxBundleRow,
  HuTaxGroupBundleRow,
  HuTranslatedText,
} from './lib/bundle';

export { HU_TAX_REPORT, huReportLineByCode } from './lib/report';
export type {
  HuReportColumn,
  HuReportCounts,
  HuReportExpression,
  HuReportFoldability,
  HuReportHeader,
  HuReportLine,
  HuTaxReport,
} from './lib/report';

export { huChartTemplateDefaults } from './lib/template-defaults';
export type {
  HuChartTemplateDefaults,
  HuTemplateDefaultValue,
  HuTemplateFieldValues,
  HuTemplateRefModel,
} from './lib/template-defaults';

export {
  checkHuVat,
  compactHuVat,
  convertHuLocalToEuVat,
  formatHuVat,
  huVatChecksum,
  huVatKind,
  isValidHuAnum,
  l10nHuEuVat,
  splitHuVat,
} from './lib/vat';
export type { HuVatKind } from './lib/vat';

export { deliveryDateOnPost, isSaleDocument, showDeliveryDate } from './lib/move';
export type { HuDeliveryDateInput, HuPostDeliveryDateInput } from './lib/move';
