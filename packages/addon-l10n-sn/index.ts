/**
 * Public Senegal localization entry point: chart-template defaults, the
 * company and association tax/tax-group/fiscal-position definitions and the
 * VAT report structure. Implementation is private under lib/
 * (packages/README.md).
 *
 * The addon's chart is a child of SYSCOHADA (companies) or SYSCEBNL
 * (associations); l10n_syscohada is not ported here, so its account rows and
 * parent company defaults are not part of this package.
 */
export type { TranslatedText } from './lib/text';

export {
  applySnCompanyDefaults,
  SN_CHART_TEMPLATE,
  SN_FISCAL_COUNTRY,
  SN_SYSCEBNL_CHART_TEMPLATE,
} from './lib/template-defaults';
export type {
  SnAccountModelSource,
  SnChartTemplate,
  SnCompanyDefaults,
} from './lib/template-defaults';

export { SN_TAX_GROUPS, SN_SYSCEBNL_TAX_GROUPS } from './lib/tax-groups';
export { SN_TAXES } from './lib/taxes-sn';
export { SN_SYSCEBNL_TAXES } from './lib/taxes-sn-syscebnl';
export { SN_FISCAL_POSITIONS, SN_SYSCEBNL_FISCAL_POSITIONS } from './lib/fiscal-positions';
export { snMapTax, snTaxMap } from './lib/fiscal-position-map';
export type {
  SnFiscalPositionBundleRow,
  SnRepartitionBundleRow,
  SnTaxBundleRow,
  SnTaxGroupBundleRow,
} from './lib/tax-types';

export { SN_TAX_REPORT } from './lib/report';
export { aggregationLineCodes, reportReferences, taxTagOfFormula } from './lib/report-references';
export { computeFoldability, computeHierarchyLevel } from './lib/report-derive';
export type {
  SnRawReportLine,
  SnReportColumn,
  SnReportEngine,
  SnReportExpression,
  SnReportFoldability,
  SnReportLine,
  SnReportReferences,
  SnTaxReport,
} from './lib/report-types';
