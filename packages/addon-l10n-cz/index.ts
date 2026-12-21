/**
 * Public Czech localization entry point: the chart bundle, chart-template
 * defaults, VAT Return structure and the pure account/company/bank/date
 * decisions of l10n_cz. Implementation is private under lib/
 * (packages/README.md); docs/diff/l10n-cz.md maps every Odoo method to
 * ported, gap or out of scope.
 */
export {
  CZ_ACCOUNTS,
  CZ_COUNTS,
  CZ_DEPRECIATION_MODELS,
  CZ_FISCAL_POSITIONS,
  CZ_PROVENANCE,
  CZ_TAG_NAMES,
  CZ_TAXES,
  CZ_TAX_GROUPS,
  CZ_TAX_OFFICES,
} from './lib/bundle';
export type {
  CzAccountBundleRow,
  CzBundleCounts,
  CzDepreciationModelBundleRow,
  CzFiscalPositionAccountMapping,
  CzFiscalPositionBundleRow,
  CzRepartitionBundleRow,
  CzTaxBundleRow,
  CzTaxGroupBundleRow,
  CzTaxOfficeBundleRow,
  CzTranslatedText,
} from './lib/bundle';

export {
  CZ_DEMO_MOVE_KEYS,
  czChartTemplateDefaults,
  czDemoMoveTaxableSupplyDates,
} from './lib/chart-template';
export type {
  CzChartTemplateDefaults,
  CzDemoMoveValues,
  CzTemplateDefaultValue,
  CzTemplateFieldValues,
  CzTemplateRefModel,
} from './lib/chart-template';

export {
  CZ_COUNTRY_SETTINGS,
  CZ_ECONOMIC_ACTIVITY_CODES,
  czCompanyIdVisible,
  czExternalLayoutCompanyIdVisible,
  czRelationshipPersonAuthorized,
  czTradeRegistryVisible,
} from './lib/company';
export type { CzCountrySettings, CzEconomicActivityCode } from './lib/company';

export {
  availableCzkQrMethods,
  buildCzkQrPayload,
  czkQrCodeGenerationParams,
  czQrErrorMessages,
  czQrInvoiceSearchDomain,
  pythonFloatRepr,
  sanitizeBankAccountNumber,
} from './lib/cz-qr';
export type {
  CzkQrCheckInput,
  CzkQrGenerationParams,
  CzkQrInput,
  CzkQrInvoice,
  CzDomain,
  CzDomainLeaf,
  CzQrMethod,
} from './lib/cz-qr';

export {
  czAccountingDateSource,
  czDefaultCurrencyRateDate,
  czInvoiceCurrencyRateDate,
  czShowTaxableSupplyDate,
  czTaxableSupplyDate,
} from './lib/move-dates';
export type {
  CzAccountingDateInput,
  CzCountryCode,
  CzDefaultRateDateInput,
  CzInvoiceRateDateInput,
  CzTaxableSupplyInput,
} from './lib/move-dates';

export { CZ_TAX_REPORT } from './lib/report';
export type {
  CzReportColumn,
  CzReportExpression,
  CzReportFoldability,
  CzReportLine,
  CzReportReferences,
  CzTaxReport,
} from './lib/report';

export {
  TAX_OFFICE_GROUP_BY_CONTEXT,
  TAX_OFFICE_NAME_SEARCH_FIELDS,
  TAX_OFFICE_ORDER,
  TAX_OFFICE_WORKPLACE_CODE_UNIQUE_MESSAGE,
  duplicateTaxOfficeWorkplaceCodes,
  sortedTaxOffices,
  taxOfficeByWorkplaceCode,
  taxOfficeNameSearchMatches,
  taxOfficesByRegion,
} from './lib/tax-office';

export {
  missingReportTags,
  reportExpression,
  reportLineByCode,
  reportTagReferences,
  unresolvedAggregationTargets,
} from './lib/vat-report';
