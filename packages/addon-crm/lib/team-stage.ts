// Pure ports of crm.lead sales-team and stage computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_team_id  :286-300
//   _compute_stage_id :339-343
// The searches behind them (`crm.team._get_default_team_id` in
// odoo-old/addons/sales_team/models/crm_team.py:19, `_stage_find` at :1001)
// stay in the caller; these functions decide keep-or-replace.

export interface TeamIdInput {
  readonly userId: bigint | null;
  readonly teamId: bigint | null;
  /** `team_id.member_ids`. */
  readonly teamMemberIds: readonly bigint[];
  /** `team_id.user_id`, the team leader. */
  readonly teamLeaderId: bigint | null;
  /** `crm.team._get_default_team_id(user_id=..., domain=...)`, resolved by the caller. */
  readonly defaultTeamId: bigint | null;
}

/**
 * `_compute_team_id` (crm_lead.py:286-300): no user keeps the current team; a
 * user who is a member or the leader of the current team keeps it; otherwise
 * the default team is assigned, which may be empty.
 */
export function computeTeamId(input: TeamIdInput): bigint | null {
  if (!input.userId) {
    return input.teamId;
  }
  const userInTeam =
    input.teamMemberIds.includes(input.userId) || input.teamLeaderId === input.userId;
  if (input.teamId && userInTeam) {
    return input.teamId;
  }
  return input.defaultTeamId;
}

export interface StageIdInput {
  readonly stageId: bigint | null;
  /** `stage_id.team_ids`. */
  readonly stageTeamIds: readonly bigint[];
  readonly teamId: bigint | null;
  /** First id of `_stage_find(domain=[('fold', '=', False)])`, resolved by the caller. */
  readonly foundStageId: bigint | null;
}

/**
 * `_compute_stage_id` (crm_lead.py:339-343): a missing stage, or one
 * restricted to teams that do not include the lead's team, is replaced by the
 * found stage; a stage with no team restriction is kept.
 */
export function computeStageId(input: StageIdInput): bigint | null {
  const restrictedToOtherTeam =
    input.teamId !== null &&
    input.stageTeamIds.length > 0 &&
    !input.stageTeamIds.includes(input.teamId);
  if (!input.stageId || restrictedToOtherTeam) {
    return input.foundStageId;
  }
  return input.stageId;
}
