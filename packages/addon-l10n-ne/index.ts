/**
 * Public Niger localization entry point: pure chart data, report structure and
 * template defaults. Implementation is private under lib/ (packages/README.md).
 */
export {
  NE_FISCAL_POSITIONS,
  NE_SYSCEBNL_FISCAL_POSITIONS,
  NE_SYSCEBNL_TAX_GROUPS,
  NE_SYSCEBNL_TAXES,
  NE_TAXES,
  NE_TAX_GROUPS,
  NE_TAX_TAG_NAMES,
} from './lib/bundle';
export type { NeFiscalPositionRow, NeRepartitionRow, NeTaxGroupRow, NeTaxRow } from './lib/bundle';
export { neFiscalPositionForCountry } from './lib/fiscal-position';
export { NE_TAX_REPORT } from './lib/report';
export type {
  NeReportColumn,
  NeReportExpression,
  NeReportFoldability,
  NeReportLine,
  NeReportReferences,
  NeTaxReport,
} from './lib/report';
export { neChartTemplateDefaults } from './lib/template-defaults';
export type {
  NeChartTemplateDefaults,
  NeTemplateDefaultValue,
  NeTemplateFieldValues,
  NeTemplateRefModel,
} from './lib/template-defaults';
export type { NeChartCode, NeTranslatedText } from './lib/types';
