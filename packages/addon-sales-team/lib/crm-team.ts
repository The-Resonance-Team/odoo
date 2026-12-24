// Pure port of Odoo 20 sales_team crm.team master data.
// Source: odoo-old/addons/sales_team/models/crm_team.py (pinned 67611077d3ee).
// Recordsets, the ORM, translations and DML stay in the caller; these
// functions only decide a value or return a check message.

/** randint(1, 11) bounds (:16), both included. */
export const CRM_TEAM_COLOR_MIN = 1;
export const CRM_TEAM_COLOR_MAX = 11;

export function computeTeamDefaultColor(random: number): number {
  const span = CRM_TEAM_COLOR_MAX - CRM_TEAM_COLOR_MIN + 1;
  return CRM_TEAM_COLOR_MIN + Math.floor(random * span);
}

/** _get_default_favorite_user_ids (:84). */
export function computeDefaultFavoriteUserIds(userId: bigint): bigint[] {
  return [userId];
}

export interface TeamCompanyMembersValues {
  readonly companyId: bigint | null;
  readonly members: readonly { readonly userCompanyIds: readonly bigint[] }[];
}

/** _constrains_company_members (:127-138). */
export function checkTeamCompanyMembers(values: TeamCompanyMembersValues): string | null {
  if (values.companyId === null) {
    return null;
  }
  const companyId = values.companyId;
  const invalid = values.members.filter((m) => !m.userCompanyIds.includes(companyId));
  if (invalid.length === 0) {
    return null;
  }
  return 'The team members are not allowed in the company of the sales team.';
}

/** _compute_is_favorite (:204-205). */
export function computeIsFavorite(favoriteUserIds: readonly bigint[], userId: bigint): boolean {
  return favoriteUserIds.includes(userId);
}

/** _inverse_is_favorite (:208-213): returns the new favorite user id list. */
export function computeFavoriteUserIdsAfterToggle(
  favoriteUserIds: readonly bigint[],
  userId: bigint,
  favorite: boolean,
): bigint[] {
  const set = new Set(favoriteUserIds);
  if (favorite) {
    set.add(userId);
  } else {
    set.delete(userId);
  }
  return [...set];
}

/** _add_members_to_favorites (:264-266). */
export function computeFavoriteUserIdsWithMembers(
  favoriteUserIds: readonly bigint[],
  memberIds: readonly bigint[],
): bigint[] {
  const set = new Set(favoriteUserIds);
  for (const id of memberIds) {
    set.add(id);
  }
  return [...set];
}

/** _compute_dashboard_button_name base value (:215-220). */
export const DEFAULT_DASHBOARD_BUTTON_NAME = 'Big Pretty Button :)';

export interface DefaultTeamCandidate {
  readonly id: bigint;
  readonly active: boolean;
  readonly companyId: bigint | null;
  readonly isMemberOrResponsible: boolean;
  readonly matchesDomain: boolean;
}

export interface DefaultTeamInput {
  readonly userId: bigint | null;
  /** default_team_id from context, if any. */
  readonly defaultTeamId: bigint | null;
  /** companies valid for the user (intersection with env). */
  readonly validCompanyIds: readonly (bigint | null)[];
  /** candidate teams already in search order. */
  readonly myTeams: readonly DefaultTeamCandidate[];
  readonly allTeams: readonly DefaultTeamCandidate[];
}

/**
 * _get_default_team_id (:19-82) heuristic, given search results and a
 * domain predicate already evaluated by the caller. Returns a team id or null.
 */
export function computeDefaultTeamId(input: DefaultTeamInput): bigint | null {
  const valid = new Set(input.validCompanyIds);
  const isActiveCompany = (c: bigint | null) => valid.has(c);

  const myActive = input.myTeams.filter(
    (t) => t.active && isActiveCompany(t.companyId) && t.isMemberOrResponsible,
  );
  let team: bigint | null = null;

  // 1
  if (myActive.length > 0) {
    const filtered = myActive.filter((t) => t.matchesDomain);
    if (filtered.length > 0) {
      if (input.defaultTeamId !== null && filtered.some((t) => t.id === input.defaultTeamId)) {
        team = input.defaultTeamId;
      } else {
        team = filtered[0].id;
      }
    }
  }
  // 2
  if (team === null && myActive.length > 0) {
    if (input.defaultTeamId !== null && myActive.some((t) => t.id === input.defaultTeamId)) {
      team = input.defaultTeamId;
    } else {
      team = myActive[0].id;
    }
  }
  // 3
  if (team === null && input.defaultTeamId !== null) {
    team = input.defaultTeamId;
  }
  // 4/5
  if (team === null) {
    const allActive = input.allTeams.filter((t) => t.active && isActiveCompany(t.companyId));
    if (allActive.length > 0) {
      const filtered = allActive.filter((t) => t.matchesDomain);
      if (filtered.length > 0) {
        team = filtered[0].id;
      } else {
        team = allActive[0].id;
      }
    }
  }
  return team;
}

export interface IsMembershipMultiInput {
  readonly configValue: boolean;
}

/** _compute_is_membership_multi (:140-143). */
export function computeIsMembershipMulti(configValue: boolean): boolean {
  return configValue;
}

/** sales_team.membership_multi config key. */
export const MEMBERSHIP_MULTI_CONFIG_KEY = 'sales_team.membership_multi';
