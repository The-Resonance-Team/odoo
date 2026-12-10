// Pure port of Odoo 20 crm.team master data.
// Sources: odoo-old/addons/crm/models/crm_team.py and
// odoo-old/addons/sales_team/models/crm_team.py (crm.team inherits it).
// Recordsets, ORM context, mail aliases, the assignment cron and DML stay in
// the caller: these functions only decide a value or return a check message.

import { computeScopedCompanyIds } from './company';

/** `MEMBER_MAX_LEAD_ASSIGNMENT_QUOTA` (crm/models/crm_team_member.py:13). */
const MEMBER_MAX_LEAD_ASSIGNMENT_QUOTA = 30000;

export interface AssignmentMember {
  readonly assignmentMax: number;
}

/**
 * `_compute_assignment_max` (crm/models/crm_team.py:53-56): the team capacity
 * is the sum of its active members' capacities. Odoo case:
 * crm/tests/test_crm_lead_assignment.py:43-44 (75 and 90) and :483 (300).
 */
export function computeAssignmentMax(members: readonly AssignmentMember[]): number {
  return members.reduce((total, member) => total + member.assignmentMax, 0);
}

/**
 * `_compute_show_assignment_max` (crm/models/crm_team.py:58-66): hide the
 * capacity input when any member reaches the max quota (unlimited).
 */
export function computeShowAssignmentMax(
  members: readonly AssignmentMember[],
  maxQuota: number = MEMBER_MAX_LEAD_ASSIGNMENT_QUOTA,
): boolean {
  return members.every((member) => member.assignmentMax < maxQuota);
}

export interface AssignedMonthMember {
  readonly leadMonthCount: number;
}

export interface AssignedMonthValues {
  readonly members: readonly AssignedMonthMember[];
  readonly assignmentMax: number;
}

export interface AssignedMonthCount {
  readonly leadAllAssignedMonthCount: number;
  readonly leadAllAssignedMonthExceeded: boolean;
}

/**
 * `_compute_lead_all_assigned_month_count` (crm/models/crm_team.py:95-99):
 * the monthly assigned count sums the members' counts and exceeds the team
 * capacity only when strictly greater.
 */
export function computeLeadAllAssignedMonthCount(values: AssignedMonthValues): AssignedMonthCount {
  const leadAllAssignedMonthCount = values.members.reduce(
    (total, member) => total + member.leadMonthCount,
    0,
  );
  return {
    leadAllAssignedMonthCount,
    leadAllAssignedMonthExceeded: leadAllAssignedMonthCount > values.assignmentMax,
  };
}

export interface TeamMembership {
  readonly userId: bigint;
  readonly active: boolean;
}

/**
 * `_compute_member_ids` (sales_team/models/crm_team.py:145-149): `member_ids`
 * is the users of the team memberships. `crm_team_member_ids` runs with
 * `active_test=True` (:110-113), so archived memberships are excluded. The
 * result keeps first-membership order; Odoo's m2m read order follows
 * `res.users._order = 'name, login'` and is not reproduced.
 */
export function computeMemberIds(memberships: readonly TeamMembership[]): bigint[] {
  const seen = new Set<bigint>();
  const userIds: bigint[] = [];
  for (const membership of memberships) {
    if (!membership.active || seen.has(membership.userId)) {
      continue;
    }
    seen.add(membership.userId);
    userIds.push(membership.userId);
  }
  return userIds;
}

export interface MemberCompanyValues {
  readonly companyId: bigint | null;
  readonly allCompanyIds: readonly bigint[];
}

/**
 * `_compute_member_company_ids` (sales_team/models/crm_team.py:196-201):
 * the team company when set, otherwise every company. The company search
 * result is an input and keeps its order. Shares computeScopedCompanyIds
 * with `_compute_user_company_ids`.
 */
export function computeMemberCompanyIds(values: MemberCompanyValues): bigint[] {
  return computeScopedCompanyIds(values);
}

export interface TeamCompanyMember {
  readonly userId: bigint;
  /** `user_id.company_ids`; empty when the user has no company. */
  readonly userCompanyIds: readonly bigint[];
}

export interface TeamCompanyValues {
  readonly companyId: bigint | null;
  readonly members: readonly TeamCompanyMember[];
}

/**
 * `_constrains_company_members` (sales_team/models/crm_team.py:127-138): on a
 * team with a company, every member's user must belong to that company
 * (`team.company_id in member.user_id.company_ids`). The port returns a short
 * descriptor instead of Odoo's translated UserError; the caller raises.
 */
export function checkTeamCompanyMembers(values: TeamCompanyValues): string | null {
  if (values.companyId === null) {
    return null;
  }
  const companyId = values.companyId;
  const invalid = values.members.filter((member) => !member.userCompanyIds.includes(companyId));
  if (invalid.length === 0) {
    return null;
  }
  return 'The team members are not allowed in the company of the sales team.';
}

export interface AssignmentDomainCheckValues {
  readonly teamName: string;
  /** `literal_eval(assignment_domain or '[]')` raised. */
  readonly parseFailed: boolean;
  /** The evaluated domain; ignored when `parseFailed` is true. */
  readonly domain?: unknown;
  /** `crm.lead.search(domain, limit=1)` raised for a truthy domain. */
  readonly searchFailed?: boolean;
}

/** Python truthiness for a value produced by `literal_eval` (domains are lists). */
function isTruthyDomain(domain: unknown): boolean {
  if (domain == null) {
    return false;
  }
  if (Array.isArray(domain)) {
    return domain.length > 0;
  }
  return Boolean(domain);
}

/**
 * `_constrains_assignment_domain` (crm/models/crm_team.py:106-114): the
 * domain must evaluate and, when non-empty, be a valid crm.lead search. The
 * Python `literal_eval` and the search stay in the caller; the port only
 * decides when Odoo raises the validation error.
 */
export function checkAssignmentDomain(values: AssignmentDomainCheckValues): string | null {
  const invalid =
    values.parseFailed || (isTruthyDomain(values.domain) && values.searchFailed === true);
  if (!invalid) {
    return null;
  }
  return `Assignment domain for team ${values.teamName} is incorrectly formatted`;
}

export interface AliasNameOnchangeValues {
  readonly useLeads: boolean;
  readonly useOpportunities: boolean;
  readonly aliasName: string | false | null;
}

/**
 * `_onchange_use_leads_opportunities` (crm/models/crm_team.py:101-104):
 * turning both lead modes off clears the alias name.
 */
export function computeAliasNameOnModeChange(
  values: AliasNameOnchangeValues,
): string | false | null {
  if (!values.useLeads && !values.useOpportunities) {
    return false;
  }
  return values.aliasName;
}

export interface AliasCreationValues {
  /** `self.id`; null on a new record. */
  readonly id: bigint | null;
  readonly useLeads: boolean;
  readonly useOpportunities: boolean;
  /** `self.alias_name` before the compute. */
  readonly aliasName: string | false | null;
  /** `literal_eval(self.alias_defaults or "{}")`, already parsed by the caller. */
  readonly aliasDefaults: Readonly<Record<string, unknown>>;
  /** `self.env.user.has_group('crm.group_use_lead')`. */
  readonly hasGroupUseLead: boolean;
}

export interface AliasCreationResult {
  readonly aliasName: string | false | null;
  readonly aliasDefaults: Readonly<Record<string, unknown>>;
}

/**
 * `_alias_get_creation_values` (crm/models/crm_team.py:171-181): on an
 * existing team, clear the alias when both lead modes are off, then set the
 * lead type and the team on the alias defaults. `alias_model_id` is an ORM
 * lookup and `literal_eval` of the Char stays in the caller; unlike Odoo the
 * port returns new objects and does not mutate its inputs.
 */
export function computeAliasCreationValues(values: AliasCreationValues): AliasCreationResult {
  if (values.id === null) {
    return { aliasName: values.aliasName, aliasDefaults: values.aliasDefaults };
  }
  const aliasName = !values.useLeads && !values.useOpportunities ? false : values.aliasName;
  return {
    aliasName,
    aliasDefaults: {
      ...values.aliasDefaults,
      type: values.hasGroupUseLead && values.useLeads ? 'lead' : 'opportunity',
      team_id: values.id,
    },
  };
}

export interface DashboardButtonValues {
  readonly useOpportunities: boolean;
  /** `super()._compute_dashboard_button_name()` result. */
  readonly baseName: string;
}

/**
 * `_compute_dashboard_button_name` (crm/models/crm_team.py:778-781; base at
 * sales_team/models/crm_team.py:215-220): a team using opportunities shows
 * "Pipeline", others keep the base name. Only the name is ported, not the
 * dashboard data.
 */
export function computeDashboardButtonName(values: DashboardButtonValues): string {
  return values.useOpportunities ? 'Pipeline' : values.baseName;
}
