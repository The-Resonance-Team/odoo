// Public entry point: pure ports of Odoo 20 sales_team addon behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, searches, writes, views, assets, controllers and access rules are
// not ported; docs/diff/sales_team.md maps every method to ported, gap or
// out of scope.

export {
  CRM_TAG_COLOR_MIN,
  CRM_TAG_COLOR_MAX,
  computeTagDefaultColor,
} from './lib/tag';

export {
  CRM_TEAM_COLOR_MIN,
  CRM_TEAM_COLOR_MAX,
  computeTeamDefaultColor,
  computeDefaultFavoriteUserIds,
  checkTeamCompanyMembers,
  computeIsFavorite,
  computeFavoriteUserIdsAfterToggle,
  computeFavoriteUserIdsWithMembers,
  DEFAULT_DASHBOARD_BUTTON_NAME,
  computeDefaultTeamId,
  computeIsMembershipMulti,
  MEMBERSHIP_MULTI_CONFIG_KEY,
} from './lib/crm-team';

export type {
  DefaultTeamCandidate,
  DefaultTeamInput,
  TeamCompanyMembersValues,
} from './lib/crm-team';

export {
  findMembershipDuplicates,
  hasMembershipDuplicates,
  checkMemberCompanyMembership,
  computeMemberUserCompanyIds,
  computeMemberIsMembershipMulti,
  computeUserInTeamsIds,
  computeMemberWarning,
  computeTeamMemberWarning,
  computeMembershipsToArchive,
} from './lib/crm-team-member';

export type {
  MembershipRecord,
  MembershipPair,
  UserInTeamsInput,
  MemberWarningInput,
  TeamMemberWarningInput,
  SynchronizeInput,
} from './lib/crm-team-member';

export {
  computeUserCrmTeamIds,
  computeSaleTeamId,
  planCrmTeamIdsSearch,
  planArchiveUserMemberships,
} from './lib/res-users';

export type {
  UserMembership,
  CrmTeamIdsSearchPlan,
} from './lib/res-users';

export {
  canExecuteActivateMultiMembership,
  ACTIVATE_MULTI_MEMBERSHIP_ACTION,
  MEMBERSHIP_MULTI_CONFIG_KEY as CRM_TEAM_FORM_MEMBERSHIP_MULTI_CONFIG_KEY,
} from './lib/crm-team-form';
