// Pure ports of the maintenance.request team, technician and kanban-stage
// computes.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 260-276, 368-387 and 495-502.

import type { OdooDomain } from './maintenance-common';

export interface TeamRecord {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

/**
 * `_get_default_team_id` (`:260-276`): a stage's teams are tried first,
 * keeping those of the current company or without a company; otherwise the
 * first team of the company, then the first team at all, is used.
 */
export function computeDefaultTeamId(values: {
  readonly stageId?: bigint | null;
  readonly stageTeams?: readonly TeamRecord[];
  readonly companyId: bigint | null;
  /** Teams in search order (`MT.search`, default order id). */
  readonly teams: readonly TeamRecord[];
}): bigint | null {
  if (values.stageId && values.stageTeams && values.stageTeams.length > 0) {
    const validTeams = values.stageTeams.filter(
      (team) => team.companyId === values.companyId || team.companyId === null,
    );
    if (validTeams.length > 0) return validTeams[0]?.id ?? null;
  }
  const companyTeam = values.teams.find((team) => team.companyId === values.companyId);
  const team = companyTeam ?? values.teams[0];
  return team?.id ?? null;
}

/**
 * `_compute_maintenance_team_id` (`:368-375`): the equipment team wins, a
 * team of another company is cleared, and a team that is not the equipment
 * team is cleared too.
 */
export function computeMaintenanceTeamId(values: {
  readonly equipmentTeamId: bigint | null;
  readonly maintenanceTeamId: bigint | null;
  readonly companyId: bigint | null;
  /** Company of a team id; a missing entry is a team without company. */
  readonly teamCompanyIds: ReadonlyMap<bigint, bigint | null>;
}): bigint | null {
  let teamId = values.maintenanceTeamId;
  if (values.equipmentTeamId !== null) teamId = values.equipmentTeamId;
  const teamCompanyId = teamId !== null ? (values.teamCompanyIds.get(teamId) ?? null) : null;
  if (teamCompanyId !== null && teamCompanyId !== values.companyId) teamId = null;
  if (values.equipmentTeamId !== null && teamId !== null && teamId !== values.equipmentTeamId) {
    teamId = null;
  }
  return teamId;
}

/**
 * `_compute_user_ids` (`:378-387`): the equipment technician (or the
 * category technician) is added to the technicians, then the users are
 * restricted to those allowed in the request company.
 */
export function computeUserIds(values: {
  readonly userIds: readonly bigint[];
  readonly hasEquipment: boolean;
  readonly equipmentTechnicianId: bigint | null;
  readonly categoryTechnicianId: bigint | null;
  readonly companyId: bigint | null;
  readonly userCompanyIds: ReadonlyMap<bigint, readonly bigint[]>;
}): bigint[] {
  let users = [...values.userIds];
  if (values.hasEquipment) {
    const technician = values.equipmentTechnicianId ?? values.categoryTechnicianId;
    if (technician !== null && !users.includes(technician)) users.push(technician);
  }
  const companyId = values.companyId;
  if (companyId !== null) {
    users = users.filter((user) => (values.userCompanyIds.get(user) ?? []).includes(companyId));
  }
  return users;
}

/**
 * `_read_group_stage_ids` (`:495-502`): the kanban shows stages without a
 * team plus the stages of the context team; without a team the domain is
 * empty. Returned in prefix notation.
 */
export function computeStageSearchDomain(teamId: bigint | null): OdooDomain {
  if (teamId === null) return [];
  return ['|', ['maintenance_team_ids', '=', false], ['maintenance_team_ids', 'in', [teamId]]];
}
