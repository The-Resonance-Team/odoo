/**
 * Public OHADA (SYSCOHADA/SYSCEBNL) localization entry point: chart bundle,
 * template defaults and pure helpers. Implementation is private under lib/
 * (packages/README.md).
 */
export { SYSCOHADA_ACCOUNTS, SYSCEBNL_ACCOUNTS, SYSCEBNL_ACCOUNT_GROUPS } from './lib/bundle';
export type { AccountDefinition, AccountGroupDefinition, TranslatedText } from './lib/bundle';
export {
  SYSCOHADA_TEMPLATE_CODE,
  SYSCEBNL_TEMPLATE_CODE,
  syscebnlTemplateDefaults,
  syscohadaTemplateDefaults,
} from './lib/template-defaults';
export type {
  ChartTemplateDefaults,
  TemplateDefaultValue,
  TemplateFieldValues,
  TemplateRefModel,
} from './lib/template-defaults';
export { resolveCompanyDefaults } from './lib/resolve';
export type { ResolvedCompanyDefault } from './lib/resolve';
export { verifyChartData } from './lib/verify';
export type { ChartDataInput, ChartDataIssue, ChartDataIssueCode } from './lib/verify';
export { accountCodeMatches, padAccountCode } from './lib/accounts';
export { SyscohadaDataError } from './lib/errors';
export type { SyscohadaDataErrorCode } from './lib/errors';
