// Public entry point: pure ports of Odoo 20 CRM master data (crm.stage,
// crm.team), crm.lead core computes and conversion values. Implementation
// lives in lib/ and is private (packages/README.md). ORM wiring, searches,
// mail/chatter, the assignment cron, conversion writes and DML are not
// ported; the docs/diff/crm-*.md ledgers map every method to ported, gap or
// out of scope.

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
  compareStageSelection,
  computeIsWonWarning,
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

export type {
  CreateDateClosedInput,
  DateClosedUpdateInput,
  DateLastStageUpdateInput,
  DateOpenInput,
  DayIntervalInput,
  LeadWriteValues,
  StageChangeInput,
  StageChangeResult,
  StageWonValues,
} from './lib/dates';
export {
  computeCreateDateClosed,
  computeDateClosedUpdate,
  computeDateLastStageUpdate,
  computeDateOpen,
  computeDayClose,
  computeDayOpen,
  computeStageChange,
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

export type {
  AutomatedProbabilityInput,
  ProbabilityLead,
  ProbabilityUpdate,
  ProbabilityUpdateInput,
  WonStatus,
  WonStatusInput,
} from './lib/probability';
export {
  computeIsAutomatedProbability,
  computeProbabilityUpdates,
  computeWonStatus,
} from './lib/probability';

export type {
  NaiveBayesInput,
  NaiveBayesResult,
  ScoringFrequency,
  ScoringLead,
  ScoringValue,
  TooltipScore,
} from './lib/scoring';
export { computeNaiveBayesProbabilities } from './lib/scoring';

export type {
  ConvertEligibilityInput,
  ConvertOpportunityInput,
  ConvertOpportunityValues,
  ConvertTeamInput,
  CreateCustomerDecision,
  CreateCustomerInput,
  CustomerPartnerValues,
  CustomerPartnerValuesInput,
  PartnerAssignmentInput,
  SalesmenAssignment,
  SalesmenAssignmentInput,
} from './lib/convert';
export {
  canConvertOpportunity,
  computeConvertOpportunityValues,
  computeConvertTeamId,
  computeCreateCustomer,
  computeCustomerPartnerValues,
  computePartnerAssignment,
  computeSalesmenAssignment,
} from './lib/convert';

export type {
  LostWriteValues,
  StageWonUpdates,
  StageWonUpdatesInput,
  UnarchiveValues,
  UnarchiveValuesInput,
  WonStageCandidate,
  WonStageWrite,
  WonStageWriteInput,
} from './lib/convert-won-lost';
export {
  computeLostWriteValues,
  computeStageWonUpdates,
  computeUnarchiveValues,
  computeWonStageWrite,
} from './lib/convert-won-lost';

export type {
  ProratedRevenueInput,
  RecurringRevenueMonthlyInput,
  RecurringRevenueMonthlyProratedInput,
  RecurringRevenueProratedInput,
} from './lib/revenue';
export {
  computeProratedRevenue,
  computeRecurringRevenueMonthly,
  computeRecurringRevenueMonthlyProrated,
  computeRecurringRevenueProrated,
} from './lib/revenue';
