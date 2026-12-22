/**
 * Public Venezuela localization entry point: chart/tax deployment bundle and
 * chart-template defaults. Implementation is private under lib/
 * (packages/README.md). docs/diff/l10n-ve.md maps every Odoo method to
 * Ported, Gap or Out of scope.
 */
export { VeLoadError } from './lib/errors';
export type { VeLoadErrorCode } from './lib/errors';
export { VE_ACCOUNTS, VE_PROVENANCE, VE_TAX_GROUPS, VE_TAXES } from './lib/bundle';
export type {
  VeAccountBundleRow,
  VeProvenance,
  VeRepartitionBundleRow,
  VeTaxBundleRow,
  VeTaxGroupBundleRow,
  VeTranslatedText,
} from './lib/bundle';
export { veChartTemplateDefaults } from './lib/template-defaults';
export type {
  VeChartTemplateDefaults,
  VeTemplateDefaultValue,
  VeTemplateFieldValues,
  VeTemplateRefModel,
} from './lib/template-defaults';
