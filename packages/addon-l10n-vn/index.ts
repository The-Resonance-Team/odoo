/**
 * Public Vietnam localization entry point: deployment bundle + loader.
 * Implementation is private under lib/ (packages/README.md).
 */
export { loadVnTaxes, vnTaxAccountClosure } from './lib/loader';
export type { VnLoadCounts, VnLoadRequest, VnLoadResult } from './lib/loader';
export { VnLoadError } from './lib/errors';
export type { VnLoadErrorCode } from './lib/errors';
export { vnChartTemplateDefaults } from './lib/template-defaults';
export type {
  VnChartTemplateDefaults,
  VnTemplateDefaultValue,
  VnTemplateFieldValues,
  VnTemplateRefModel,
} from './lib/template-defaults';

export type {
  VnEmvQrInput,
  VnPartner,
  VnPartnerBank,
  VnQrCheckInput,
  VnQrCurrency,
} from './lib/vietqr';
export {
  buildVnEmvQrPayload,
  checkVnProxy,
  checkVnQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  removeVietnameseAccents,
  vnQrErrorMessage,
} from './lib/vietqr';
export { VN_ACCOUNTS, VN_TAG_NAMES, VN_TAX_GROUPS, VN_TAXES } from './lib/bundle';
export type {
  VnAccountBundleRow,
  VnRepartitionBundleRow,
  VnTaxBundleRow,
  VnTaxGroupBundleRow,
  VnTranslatedText,
} from './lib/bundle';
export {
  VN_VAT_REDUCTION_RATE,
  VN_VAT_REDUCTION_WINDOWS,
  vnRateVersionsForTax,
} from './lib/vat-reduction';
export type { VnRateVersionRow, VnVatReductionWindow } from './lib/vat-reduction';

export { VN_TAX_REPORT } from './lib/report';
export type {
  VnReportColumn,
  VnReportExpression,
  VnReportFoldability,
  VnReportLine,
  VnReportReferences,
  VnTaxReport,
} from './lib/report';
export { loadVnTaxReport } from './lib/report-loader';
export type { VnReportLoadCounts, VnReportLoadResult } from './lib/report-loader';
