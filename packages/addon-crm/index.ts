// Public entry point: pure ports of Odoo 20 CRM master data (crm.stage,
// crm.team) and crm.lead core computes. Implementation lives in lib/ and is
// private (packages/README.md). ORM wiring, searches, mail/chatter, the
// assignment cron, conversion writes and DML are not ported; the
// docs/diff/crm-*.md ledgers map every method to ported, gap or out of scope.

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
export type { CompanyCurrencyInput, CompanyIdInput, UserCompanyIdsInput } from './lib/company';
export { computeCompanyCurrency, computeCompanyId, computeUserCompanyIds } from './lib/company';

export type { StageIdInput, TeamIdInput } from './lib/team-stage';
export { computeStageId, computeTeamId } from './lib/team-stage';

export type { DateLastStageUpdateInput, DateOpenInput, DayIntervalInput } from './lib/dates';
export {
  computeDateLastStageUpdate,
  computeDateOpen,
  computeDayClose,
  computeDayOpen,
} from './lib/dates';

export type {
  ContactNameInput,
  LangIdInput,
  LeadAddressValues,
  NameInput,
  PartnerAddressValuesInput,
  PartnerFieldInput,
  PartnerNameInput,
} from './lib/partner';
export {
  computeContactName,
  computeFunction,
  computeLangId,
  computeName,
  computePartnerAddressValues,
  computePartnerName,
  computeWebsite,
} from './lib/partner';

export type { EmailFromInput, PhoneInput } from './lib/contact';
export { computeEmailFrom, computePhone } from './lib/contact';
