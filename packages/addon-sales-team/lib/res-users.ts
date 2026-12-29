// Pure port of Odoo 20 sales_team res.users behavior.
// Source: odoo-old/addons/sales_team/models/res_users.py (pinned 67611077d3ee).

export interface UserMembership {
  readonly teamId: bigint;
  readonly active: boolean;
  readonly createDate: Date;
  readonly id: bigint;
}

/** _compute_crm_team_ids (:20-22): active memberships' team ids, unique, membership order. */
export function computeUserCrmTeamIds(memberships: readonly UserMembership[]): bigint[] {
  const seen = new Set<bigint>();
  const ids: bigint[] = [];
  for (const m of memberships) {
    if (!m.active) continue;
    if (seen.has(m.teamId)) continue;
    seen.add(m.teamId);
    ids.push(m.teamId);
  }
  return ids;
}

/** _compute_sale_team_id (:40-46): first membership by create date (then id). */
export function computeSaleTeamId(memberships: readonly UserMembership[]): bigint | null {
  const active = memberships.filter((m) => m.active);
  if (active.length === 0) {
    return null;
  }
  const sorted = [...active].sort((a, b) => {
    const byDate = a.createDate.getTime() - b.createDate.getTime();
    if (byDate !== 0) return byDate;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return sorted[0].teamId;
}

export interface CrmTeamIdsSearchPlan {
  readonly mode: 'ids' | 'domain';
  readonly userIds?: readonly bigint[];
}

/** _search_crm_team_ids (:24-38): returns ids when below IN_MAX, else domain. */
export function planCrmTeamIdsSearch(
  matchedUserIds: readonly bigint[],
  inMax: number = 10_000,
): CrmTeamIdsSearchPlan {
  if (matchedUserIds.length < inMax) {
    return { mode: 'ids', userIds: matchedUserIds };
  }
  return { mode: 'domain' };
}

/** action_archive (:48-50): archive memberships for these users. */
export function planArchiveUserMemberships(userIds: readonly bigint[]): {
  readonly userIds: readonly bigint[];
} {
  return { userIds };
}
