// Public entry point: pure ports of Odoo 20 auth_ldap behavior
// (res.company.ldap configuration, LDAP filter formatting and entry selection,
// authentication and password-change decisions, res.users login fallbacks and
// the connection-test notifications). Implementation lives in lib/ and is
// private (packages/README.md). The network calls, ORM reads and writes,
// session handling, controllers and views are not ported;
// docs/diff/auth-ldap.md maps every method to ported, gap or out of scope.

export {
  LDAP_CONFIG_DEFAULTS,
  LDAP_CONFIG_ORDER,
  LDAP_CONFIG_READ_FIELDS,
  LDAP_IDENTITY_CHECK_ENTRY,
  LDAP_IDENTITY_CHECK_LAST,
  LDAP_IDENTITY_CHECK_TIMEOUT,
  ldapConfigSearch,
  ldapConfigSearchDomain,
} from './lib/config';
export type { LdapDomainLeaf } from './lib/config';

export {
  buildLdapUri,
  LDAP_SEARCH_TIMEOUT_SECONDS,
  ldapConnectionOptions,
  ldapQueryBindCredentials,
  odooBool,
  resolveLdapQueryResults,
  shouldDisableReferrals,
} from './lib/connection';
export type {
  LdapConnectionConfig,
  LdapConnectionOptions,
  LdapQueryBindInput,
  LdapQueryError,
} from './lib/connection';

export { countFilterPlaceholders, escapeLdapFilterValue, formatLdapFilter } from './lib/filter';

export { mapLdapAttributes, selectLdapEntry, SINGLE_EMAIL_RE } from './lib/entry';
export type {
  LdapAttributeMap,
  LdapSearchResult,
  LdapUserValues,
  MapLdapAttributesInput,
  SelectedLdapEntry,
} from './lib/entry';

export {
  buildLdapIdentityCheck,
  isIdentityCheckFresh,
  planLdapAuthentication,
  resolveLdapBind,
  sameIdentityCheckEntry,
} from './lib/authenticate';
export type {
  BuildLdapIdentityCheckInput,
  IdentityCheckFreshness,
  LdapAuthentication,
  LdapAuthenticationPlan,
  LdapBindOutcome,
  LdapBindRequest,
  LdapIdentityCheckEntry,
  LdapIdentityCheckSession,
  PlanLdapAuthenticationInput,
  ResolveLdapBindInput,
} from './lib/authenticate';

export { LDAP_NO_LOCAL_USER_MESSAGE, normalizeLdapLogin, planGetOrCreateUser } from './lib/user';
export type { ExistingLdapUser, GetOrCreateUserPlan, PlanGetOrCreateUserInput } from './lib/user';

export {
  canChangeLdapPassword,
  ldapPasswordModify,
  planLdapPasswordChange,
  resolveLdapPasswordModify,
} from './lib/password-change';
export type {
  LdapModifyOutcome,
  LdapPasswordChangeAccess,
  LdapPasswordChangePlan,
  LdapPasswordModify,
  PlanLdapPasswordChangeInput,
} from './lib/password-change';

export { ldapConnectionTestNotification } from './lib/connection-test';
export type {
  LdapConnectionRef,
  LdapConnectionTestOutcome,
  LdapNotificationAction,
} from './lib/connection-test';

export {
  ldapAuthResult,
  planLdapCheckCredentials,
  planLdapLogin,
  planUserPasswordChange,
} from './lib/users-auth';
export type {
  LdapAuthResult,
  LdapCredentialPlan,
  LdapLoginPlan,
  PlanLdapCheckCredentialsInput,
  PlanLdapLoginInput,
  PlanUserPasswordChangeInput,
  UserPasswordChangePlan,
} from './lib/users-auth';
