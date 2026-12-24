// Pure port of Odoo 20 sales_team crm.team.member behavior.
// Source: odoo-old/addons/sales_team/models/crm_team_member.py (pinned 67611077d3ee).

export interface MembershipRecord {
  readonly id: bigint;
  readonly userId: bigint;
  readonly teamId: bigint;
  readonly active: boolean;
}

export interface MembershipPair {
  readonly userId: bigint;
  readonly teamId: bigint;
}

export function findMembershipDuplicates(
  self: readonly MembershipRecord[],
  existing: readonly MembershipRecord[],
): MembershipRecord[] {
  const duplicates: MembershipRecord[] = [];
  const activeRecords = new Map<bigint, bigint>();
  for (const m of self) {
    if (m.active) {
      activeRecords.set(m.userId, m.teamId);
    }
  }
  for (const membership of self) {
    const potential = existing.filter(
      (m) =>
        m.userId === membership.userId &&
        m.teamId === membership.teamId &&
        m.id !== membership.id,
    );
    if (potential.length === 0 || potential.length > 1) {
      duplicates.push(...potential);
      continue;
    }
    const pot = potential[0];
    if (activeRecords.has(pot.userId)) {
      duplicates.push(pot);
    } else {
      activeRecords.set(pot.userId, pot.teamId);
    }
  }
  return duplicates;
}

export function hasMembershipDuplicates(
  self: readonly MembershipRecord[],
  existing: readonly MembershipRecord[],
): boolean {
  return findMembershipDuplicates(self, existing).length > 0;
}

export function checkMemberCompanyMembership(
  teamCompanyId: bigint | null,
  userCompanyIds: readonly bigint[],
): string | null {
  if (teamCompanyId === null) {
    return null;
  }
  if (userCompanyIds.includes(teamCompanyId)) {
    return null;
  }
  return 'User is not allowed in the company of the sales team.';
}

export function computeMemberUserCompanyIds(
  teamCompanyId: bigint | null,
  allCompanyIds: readonly bigint[],
): bigint[] {
  return teamCompanyId !== null ? [teamCompanyId] : [...allCompanyIds];
}

export function computeMemberIsMembershipMulti(configValue: boolean): boolean {
  return configValue;
}

export interface UserInTeamsInput {
  readonly isMembershipMulti: boolean;
  readonly otherMembershipUserIds: readonly bigint[] | null;
  readonly currentTeamMemberIds: readonly bigint[];
  readonly defaultTeamMemberIds: readonly bigint[];
  readonly allUserIds: readonly bigint[];
  readonly hasCurrentTeam: boolean;
  readonly hasDefaultTeam: boolean;
}

export function computeUserInTeamsIds(input: UserInTeamsInput): bigint[] {
  if (input.isMembershipMulti) {
    return [];
  }
  if (input.otherMembershipUserIds !== null && input.otherMembershipUserIds.length > 0) {
    return [...input.otherMembershipUserIds];
  }
  if (input.hasCurrentTeam) {
    return [...input.currentTeamMemberIds];
  }
  if (input.hasDefaultTeam) {
    return [...input.defaultTeamMemberIds];
  }
  return [...input.allUserIds];
}

export interface MemberWarningInput {
  readonly isMembershipMulti: boolean;
  readonly active: boolean;
  readonly otherTeamIds: readonly bigint[];
  readonly otherTeamNames: readonly string[];
  readonly userName: string;
}

export function computeMemberWarning(input: MemberWarningInput): string | null {
  if (input.isMembershipMulti) {
    return null;
  }
  if (!input.active) {
    return null;
  }
  if (input.otherTeamIds.length === 0) {
    return null;
  }
  return `${input.userName} already in other teams (${input.otherTeamNames.join(', ')}).`;
}

export interface TeamMemberWarningInput {
  readonly isMembershipMulti: boolean;
  readonly teamMemberUserIds: readonly bigint[];
  readonly otherMemberships: readonly { readonly userId: bigint; readonly teamName: string }[];
}

export function computeTeamMemberWarning(input: TeamMemberWarningInput): string | null {
  if (input.isMembershipMulti) {
    return null;
  }
  if (input.otherMemberships.length === 0) {
    return null;
  }
  const userNames = [...new Set(input.otherMemberships.map((m) => String(m.userId)))];
  const teamNames = [...new Set(input.otherMemberships.map((m) => m.teamName))];
  return `${userNames.join(', ')} already in other teams (${teamNames.join(', ')}).`;
}

export interface SynchronizeInput {
  readonly newPairs: readonly MembershipPair[];
  readonly existing: readonly MembershipRecord[];
}

export function computeMembershipsToArchive(input: SynchronizeInput): bigint[] {
  const userMemberships = new Map<bigint, MembershipRecord[]>();
  for (const m of input.existing) {
    if (!m.active) continue;
    const arr = userMemberships.get(m.userId) ?? [];
    arr.push(m);
    userMemberships.set(m.userId, arr);
  }
  const toArchive = new Set<bigint>();
  for (const pair of input.newPairs) {
    const memberships = userMemberships.get(pair.userId) ?? [];
    for (const m of memberships) {
      if (m.teamId !== pair.teamId) {
        toArchive.add(m.id);
      }
    }
  }
  return [...toArchive];
}
