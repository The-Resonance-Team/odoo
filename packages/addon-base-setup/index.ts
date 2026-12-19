// Public entry point: pure ports of Odoo 20 base_setup behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/base-setup.md maps every method to ported, gap or out of scope.

export type { WindowAction } from './lib/action';

export { buildCompanyAction, computeCompanyInformations, isRootCompany } from './lib/company';
export type { CompanyInformationValues } from './lib/company';

export {
  buildDefaultUserGroupsAction,
  buildReportViewAction,
  editExternalHeader,
} from './lib/settings-actions';

export { SHOW_EFFECT_PARAMETER, showEffectSessionInfo } from './lib/session';
export type { ShowEffectSessionInfo } from './lib/session';

export {
  checkCredentialsLimit,
  collectKpiProviderSummaries,
  defaultKpiSummary,
  isDatabaseVersionCompatible,
  MAX_KPI_CREDENTIALS,
  planKpiProviders,
} from './lib/kpi';
export type {
  KpiManifest,
  KpiModuleImporter,
  KpiProviderEntry,
  KpiProviderFailure,
  KpiProviderFunction,
  KpiProvidersPlan,
  KpiSummaryCollection,
  KpiSummaryError,
} from './lib/kpi';

export {
  buildDeactivatedUserDomain,
  DISCUSS_REQUIRED_ERROR,
  planWebCreateUsers,
} from './lib/users';
export type {
  ContactParser,
  DeactivatedUser,
  ParsedContact,
  UserDomain,
  UserDomainLeaf,
  WebCreateUsersPlan,
  WebCreateUserValues,
} from './lib/users';
