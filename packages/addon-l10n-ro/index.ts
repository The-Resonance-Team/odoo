/**
 * Public Romania localization entry point: deployment bundle, report
 * structure and the pure l10n_ro helpers. Implementation is private under
 * lib/ (packages/README.md).
 */
export {
  RO_ACCOUNTS,
  RO_COUNTS,
  RO_FISCAL_POSITIONS,
  RO_PROVENANCE,
  RO_TAG_NAMES,
  RO_TAXES,
  RO_TAX_GROUPS,
} from './lib/bundle';
export type {
  RoAccountBundleRow,
  RoBundleCounts,
  RoFiscalPositionBundleRow,
  RoRepartitionBundleRow,
  RoTaxBundleRow,
  RoTaxGroupBundleRow,
  RoTranslatedText,
} from './lib/bundle';

export {
  RO_VAT_REPORT,
  roReportAggregationLineCodes,
  roReportExpressions,
  roReportLineByCode,
  roReportLines,
  roReportTagReferences,
} from './lib/report';
export type {
  RoReportColumn,
  RoReportExpression,
  RoReportFoldability,
  RoReportLine,
  RoReportReferences,
  RoVatReport,
} from './lib/report';

export { roAccountCode, roChartTemplateDefaults } from './lib/template-defaults';
export type {
  RoChartTemplateDefaults,
  RoReconcileLineDefault,
  RoReconcileModelDefault,
  RoTemplateDefaultValue,
  RoTemplateFieldValues,
  RoTemplateRefModel,
} from './lib/template-defaults';

export { RO_NRC, RO_NRC_FIELD, roCommercialFields } from './lib/partner';
export type { RoNrcField } from './lib/partner';

export { roTax, roTaxGroup, roTaxRate, roTaxTagNames } from './lib/taxes';
export { roFiscalPosition, roMapTaxes } from './lib/fiscal-position';

export { RO_MODULE, roMigrationTargets } from './lib/migration';
export type { RoMigrationTargets } from './lib/migration';

export { RoLoadError } from './lib/errors';
export type { RoLoadErrorCode } from './lib/errors';
