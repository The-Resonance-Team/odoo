// Public entry point: pure ports of Odoo 20 crm.stage and crm.team master
// data. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, mail aliases/chatter, dashboard data and DML are not ported;
// docs/diff/crm-master.md maps every method to ported, gap or out of scope.

export type {
  IsWonWarning,
  IsWonWarningValues,
  StageDomainCondition,
  StageDomainGroup,
  StageDomainOperator,
  StageOrderValues,
  StagePipelineValues,
} from './lib/crm-stage';
export {
  compareStages,
  computeIsWonWarning,
  computeTeamCount,
  getPipelineStages,
  getVisibleStagesDomain,
} from './lib/crm-stage';

export type {
  AliasCreationResult,
  AliasCreationValues,
  AliasNameOnchangeValues,
  AssignedMonthCount,
  AssignedMonthMember,
  AssignedMonthValues,
  AssignmentDomainCheckValues,
  AssignmentMember,
  DashboardButtonValues,
  MemberCompanyValues,
  TeamCompanyMember,
  TeamCompanyValues,
  TeamMembership,
} from './lib/crm-team';
export {
  checkAssignmentDomain,
  checkTeamCompanyMembers,
  computeAliasCreationValues,
  computeAliasNameOnModeChange,
  computeAssignmentMax,
  computeDashboardButtonName,
  computeLeadAllAssignedMonthCount,
  computeMemberCompanyIds,
  computeMemberIds,
  computeShowAssignmentMax,
} from './lib/crm-team';
