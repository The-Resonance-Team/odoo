/**
 * Public Comoros localization entry point: chart definitions and the pure
 * decisions around them. Implementation is private under lib/
 * (packages/README.md).
 */
export { KM_CHART, KM_SYSCEBNL_CHART } from './lib/charts';
export type { KmChart } from './lib/charts';

export { KM_TAX_REPORT } from './lib/report';
export {
  aggregationLineCodes,
  aggregationTerms,
  missingTaxTagNames,
  reportExpressions,
  taxTagName,
  taxTagNames,
} from './lib/report-references';
export { computeFoldability, computeHierarchyLevel } from './lib/report-lines';
export type {
  KmAggregationTerm,
  KmReportColumn,
  KmReportDateScope,
  KmReportEngine,
  KmReportExpression,
  KmReportFoldability,
  KmReportLine,
  KmTaxReport,
} from './lib/report-types';

export {
  KM_ACCOUNT_SOURCE,
  KM_COMPANY_OVERRIDES,
  KM_SYSCEBNL_ACCOUNT_SOURCE,
  KM_SYSCEBNL_COMPANY_OVERRIDES,
  KM_SYSCEBNL_TEMPLATE_LAYER,
  KM_TEMPLATE_LAYER,
  SYSCOHADA_COMPANY_DEFAULTS,
  SYSCOHADA_TEMPLATE_LAYER,
  SYSCEBNL_COMPANY_DEFAULTS,
  SYSCEBNL_TEMPLATE_LAYER,
  kmCompanyDefaults,
  kmEffectiveTemplateData,
  kmSyscebnlCompanyDefaults,
  kmSyscebnlEffectiveTemplateData,
  mergeTemplateLayers,
} from './lib/template-defaults';
export type {
  KmAccountTemplateSource,
  KmTemplateData,
  KmTemplateLayer,
} from './lib/template-defaults';

export { KM_SYSCEBNL_TAX_GROUPS, KM_TAX_GROUPS } from './lib/tax-groups';
export { KM_FISCAL_POSITIONS, KM_SYSCEBNL_FISCAL_POSITIONS } from './lib/fiscal-positions';
export { KM_TAXES } from './lib/taxes-km';
export { KM_SYSCEBNL_TAXES } from './lib/taxes-syscebnl';
export type {
  KmDocumentType,
  KmFiscalPosition,
  KmRepartitionType,
  KmTax,
  KmTaxGroup,
  KmTaxRepartitionLine,
  KmTemplateDefaultValue,
  KmTemplateFieldValues,
  KmTemplateRefModel,
  KmTranslatedText,
} from './lib/types';
