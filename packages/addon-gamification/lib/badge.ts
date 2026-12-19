// Pure ports of the badge decisions of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/gamification_badge.py
//   _get_owners_info        :87-116
//   _get_badge_user_stats   :118-141
//   _remaining_sending_calc :143-158
//   check_granting          :160-179
//   _can_grant_badge        :181-202
// and wizard/grant_badge.py action_grant_badge :16-32.
//
// The functions take plain values: no recordset, ORM, database or access.
// Translated message texts are replaced by an error descriptor.

/** `gamification.badge` permission codes (gamification_badge.py:17-21). */
export const CAN_GRANT = 1;
export const NOBODY_CAN_GRANT = 2;
export const USER_NOT_VIP = 3;
export const BADGE_REQUIRED = 4;
export const TOO_MANY = 5;

export type BadgeGrantStatus =
  | typeof CAN_GRANT
  | typeof NOBODY_CAN_GRANT
  | typeof USER_NOT_VIP
  | typeof BADGE_REQUIRED
  | typeof TOO_MANY;

export type BadgeRuleAuth = 'everyone' | 'users' | 'having' | 'nobody';

export interface BadgeGrantInput {
  /** `self.env.is_admin()`. */
  readonly isAdmin: boolean;
  readonly ruleAuth: BadgeRuleAuth;
  readonly userId: number;
  /** `rule_auth_user_ids.ids`. */
  readonly authorizedUserIds: readonly number[];
  /** Every badge id the user owns (`all_user_badges.ids`). */
  readonly userBadgeIds: readonly number[];
  /** `rule_auth_badge_ids.ids`. */
  readonly requiredBadgeIds: readonly number[];
  readonly ruleMax: boolean;
  readonly ruleMaxNumber: number;
  /** `stat_my_monthly_sending`. */
  readonly statMyMonthlySending: number;
}

/**
 * _can_grant_badge (gamification_badge.py:181-202): administrators always
 * may; otherwise the allowance rule decides ('nobody' refuses, 'users'
 * requires membership, 'having' requires every listed badge), and a monthly
 * limit refuses once the user's sending count reaches it. 'everyone' has no
 * check.
 */
export function canGrantBadge(input: BadgeGrantInput): BadgeGrantStatus {
  if (input.isAdmin) {
    return CAN_GRANT;
  }
  if (input.ruleAuth === 'nobody') {
    return NOBODY_CAN_GRANT;
  }
  if (input.ruleAuth === 'users' && !input.authorizedUserIds.includes(input.userId)) {
    return USER_NOT_VIP;
  }
  if (input.ruleAuth === 'having') {
    const owned = new Set(input.userBadgeIds);
    if (input.requiredBadgeIds.some((badgeId) => !owned.has(badgeId))) {
      return BADGE_REQUIRED;
    }
  }
  if (input.ruleMax && input.statMyMonthlySending >= input.ruleMaxNumber) {
    return TOO_MANY;
  }
  return CAN_GRANT;
}

export type BadgeGrantingError =
  | 'cannot_send'
  | 'not_allowed'
  | 'missing_badges'
  | 'too_many'
  | 'unknown';

export type BadgeGrantingResult =
  | { readonly granted: true }
  | { readonly granted: false; readonly error: BadgeGrantingError };

/**
 * check_granting (gamification_badge.py:160-179): the user error raised for
 * each permission code. An unknown code is logged and refuses without an
 * error message in Odoo; here it is the 'unknown' descriptor.
 */
export function checkGranting(status: number): BadgeGrantingResult {
  switch (status) {
    case CAN_GRANT:
      return { granted: true };
    case NOBODY_CAN_GRANT:
      return { granted: false, error: 'cannot_send' };
    case USER_NOT_VIP:
      return { granted: false, error: 'not_allowed' };
    case BADGE_REQUIRED:
      return { granted: false, error: 'missing_badges' };
    case TOO_MANY:
      return { granted: false, error: 'too_many' };
    default:
      return { granted: false, error: 'unknown' };
  }
}

/**
 * _remaining_sending_calc (gamification_badge.py:143-158): 0 when the badge
 * cannot be granted at all, -1 (infinite, not displayed) without a monthly
 * limit, otherwise the limit minus this month's sending count.
 */
export function remainingSending(
  status: number,
  ruleMax: boolean,
  ruleMaxNumber: number,
  statMyMonthlySending: number,
): number {
  if (status !== CAN_GRANT) {
    return 0;
  }
  if (!ruleMax) {
    return -1;
  }
  return ruleMaxNumber - statMyMonthlySending;
}

export interface BadgeOwner {
  readonly badgeId: number;
  readonly userId: number;
}

export interface BadgeOwnersInfo {
  readonly grantedCount: number;
  readonly grantedUsersCount: number;
  readonly uniqueOwnerIds: readonly number[];
}

/**
 * _get_owners_info (gamification_badge.py:87-116): per badge, the number of
 * grants, the number of distinct owners and their ids. A badge without owners
 * gets zeroes and an empty list. The unique owner ids are in first-appearance
 * order; Odoo gets them from a read group recordset whose order is not part of
 * the contract.
 */
export function computeOwnersInfo(
  badgeIds: readonly number[],
  owners: readonly BadgeOwner[],
): Map<number, BadgeOwnersInfo> {
  const uniqueByBadge = new Map<number, number[]>();
  const counts = new Map<number, number>();
  for (const badgeId of badgeIds) {
    uniqueByBadge.set(badgeId, []);
    counts.set(badgeId, 0);
  }
  for (const owner of owners) {
    const unique = uniqueByBadge.get(owner.badgeId);
    if (!unique) continue;
    counts.set(owner.badgeId, (counts.get(owner.badgeId) ?? 0) + 1);
    if (!unique.includes(owner.userId)) {
      unique.push(owner.userId);
    }
  }
  const result = new Map<number, BadgeOwnersInfo>();
  for (const badgeId of badgeIds) {
    const unique = uniqueByBadge.get(badgeId) ?? [];
    result.set(badgeId, {
      grantedCount: counts.get(badgeId) ?? 0,
      grantedUsersCount: unique.length,
      uniqueOwnerIds: unique,
    });
  }
  return result;
}

export interface BadgeOwnerRecord {
  readonly userId: number;
  readonly createUid: number;
  /** `create_date`, an Odoo UTC datetime string. */
  readonly createDate: string;
}

export interface BadgeUserStats {
  readonly statMy: number;
  readonly statThisMonth: number;
  readonly statMyThisMonth: number;
  readonly statMyMonthlySending: number;
}

/**
 * _get_badge_user_stats (gamification_badge.py:118-141): the four counters of
 * one badge, with the month starting on its first day. Odoo compares
 * `create_date.date()` (the UTC date of the stored timestamp) with
 * `date.today()`, so dates are compared as `YYYY-MM-DD` strings.
 */
export function computeBadgeUserStats(
  owners: readonly BadgeOwnerRecord[],
  currentUserId: number,
  today: string,
): BadgeUserStats {
  const firstMonthDay = `${today.slice(0, 7)}-01`;
  let statMy = 0;
  let statThisMonth = 0;
  let statMyThisMonth = 0;
  let statMyMonthlySending = 0;
  for (const owner of owners) {
    const created = owner.createDate.slice(0, 10);
    const thisMonth = created >= firstMonthDay;
    if (owner.userId === currentUserId) {
      statMy += 1;
    }
    if (thisMonth) {
      statThisMonth += 1;
    }
    if (owner.userId === currentUserId && thisMonth) {
      statMyThisMonth += 1;
    }
    if (owner.createUid === currentUserId && thisMonth) {
      statMyMonthlySending += 1;
    }
  }
  return { statMy, statThisMonth, statMyThisMonth, statMyMonthlySending };
}

/**
 * action_grant_badge (wizard/grant_badge.py:16-32): a user cannot grant a
 * badge to themself. Returns the error descriptor, or null when allowed.
 */
export function badgeWizardSelfGrantError(uid: number, targetUserId: number): 'self_grant' | null {
  return uid === targetUserId ? 'self_grant' : null;
}

export interface BadgeUserCreateValues {
  readonly userId: number;
  readonly senderId: number;
  readonly badgeId: number;
  readonly comment: string | false;
}

/** The values action_grant_badge creates for one wizard line. */
export function badgeWizardCreateValues(
  targetUserId: number,
  senderId: number,
  badgeId: number,
  comment: string | false,
): BadgeUserCreateValues {
  return { userId: targetUserId, senderId, badgeId, comment };
}

/** The values _reward_user creates for a challenge reward. */
export function challengeRewardBadgeValues(
  userId: number,
  badgeId: number,
  challengeId: number,
): { readonly userId: number; readonly badgeId: number; readonly challengeId: number } {
  return { userId, badgeId, challengeId };
}
