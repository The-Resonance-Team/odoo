import { describe, expect, test } from 'bun:test';

import {
  BADGE_REQUIRED,
  CAN_GRANT,
  NOBODY_CAN_GRANT,
  TOO_MANY,
  USER_NOT_VIP,
  badgeWizardCreateValues,
  badgeWizardSelfGrantError,
  canGrantBadge,
  challengeRewardBadgeValues,
  checkGranting,
  computeBadgeUserStats,
  computeOwnersInfo,
  remainingSending,
  type BadgeGrantInput,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_badge.py,
// wizard/grant_badge.py.

function grant(overrides: Partial<BadgeGrantInput> = {}): BadgeGrantInput {
  return {
    isAdmin: false,
    ruleAuth: 'everyone',
    userId: 1,
    authorizedUserIds: [],
    userBadgeIds: [],
    requiredBadgeIds: [],
    ruleMax: false,
    ruleMaxNumber: 0,
    statMyMonthlySending: 0,
    ...overrides,
  };
}

describe('canGrantBadge (gamification_badge.py:181-202)', () => {
  test('an administrator always may grant', () => {
    expect(canGrantBadge(grant({ isAdmin: true, ruleAuth: 'nobody' }))).toBe(CAN_GRANT);
    expect(
      canGrantBadge(
        grant({ isAdmin: true, ruleMax: true, ruleMaxNumber: 1, statMyMonthlySending: 9 }),
      ),
    ).toBe(CAN_GRANT);
  });

  test('the nobody rule refuses everyone else', () => {
    expect(canGrantBadge(grant({ ruleAuth: 'nobody' }))).toBe(NOBODY_CAN_GRANT);
  });

  test('the users rule needs the user in the allowed list', () => {
    expect(canGrantBadge(grant({ ruleAuth: 'users', authorizedUserIds: [2] }))).toBe(USER_NOT_VIP);
    expect(canGrantBadge(grant({ ruleAuth: 'users', authorizedUserIds: [1, 2] }))).toBe(CAN_GRANT);
  });

  test('the having rule needs every required badge', () => {
    expect(
      canGrantBadge(grant({ ruleAuth: 'having', requiredBadgeIds: [4, 5], userBadgeIds: [4] })),
    ).toBe(BADGE_REQUIRED);
    expect(
      canGrantBadge(
        grant({ ruleAuth: 'having', requiredBadgeIds: [4, 5], userBadgeIds: [4, 5, 6] }),
      ),
    ).toBe(CAN_GRANT);
  });

  test('the monthly limit refuses at the limit', () => {
    expect(canGrantBadge(grant({ ruleMax: true, ruleMaxNumber: 2, statMyMonthlySending: 2 }))).toBe(
      TOO_MANY,
    );
    expect(canGrantBadge(grant({ ruleMax: true, ruleMaxNumber: 2, statMyMonthlySending: 1 }))).toBe(
      CAN_GRANT,
    );
    expect(
      canGrantBadge(grant({ ruleMax: false, ruleMaxNumber: 1, statMyMonthlySending: 5 })),
    ).toBe(CAN_GRANT);
  });
});

describe('checkGranting (gamification_badge.py:160-179)', () => {
  test('maps every permission code', () => {
    expect(checkGranting(CAN_GRANT)).toEqual({ granted: true });
    expect(checkGranting(NOBODY_CAN_GRANT)).toEqual({ granted: false, error: 'cannot_send' });
    expect(checkGranting(USER_NOT_VIP)).toEqual({ granted: false, error: 'not_allowed' });
    expect(checkGranting(BADGE_REQUIRED)).toEqual({ granted: false, error: 'missing_badges' });
    expect(checkGranting(TOO_MANY)).toEqual({ granted: false, error: 'too_many' });
    expect(checkGranting(99)).toEqual({ granted: false, error: 'unknown' });
  });
});

describe('remainingSending (gamification_badge.py:143-158)', () => {
  test('zero when refused, -1 when unlimited, else the rest', () => {
    expect(remainingSending(USER_NOT_VIP, false, 0, 0)).toBe(0);
    expect(remainingSending(CAN_GRANT, false, 0, 0)).toBe(-1);
    expect(remainingSending(CAN_GRANT, true, 5, 2)).toBe(3);
    expect(remainingSending(CAN_GRANT, true, 5, 5)).toBe(0);
  });
});

describe('computeOwnersInfo (gamification_badge.py:87-116)', () => {
  test('counts grants, distinct owners, and defaults for an ownerless badge', () => {
    const info = computeOwnersInfo(
      [1, 2],
      [
        { badgeId: 1, userId: 10 },
        { badgeId: 1, userId: 10 },
        { badgeId: 1, userId: 11 },
      ],
    );
    expect(info.get(1)).toEqual({
      grantedCount: 3,
      grantedUsersCount: 2,
      uniqueOwnerIds: [10, 11],
    });
    expect(info.get(2)).toEqual({ grantedCount: 0, grantedUsersCount: 0, uniqueOwnerIds: [] });
  });
});

describe('computeBadgeUserStats (gamification_badge.py:118-141)', () => {
  test('splits the counters by user, sender and current month', () => {
    const stats = computeBadgeUserStats(
      [
        { userId: 1, createUid: 1, createDate: '2021-06-01 08:00:00' },
        { userId: 1, createUid: 2, createDate: '2021-06-30 23:59:59' },
        { userId: 2, createUid: 1, createDate: '2021-05-31 23:59:59' },
        { userId: 2, createUid: 2, createDate: '2021-07-01 00:00:00' },
      ],
      1,
      '2021-06-15',
    );
    // Odoo only compares against the first day of the month: July 1 still counts.
    expect(stats).toEqual({
      statMy: 2,
      statThisMonth: 3,
      statMyThisMonth: 2,
      statMyMonthlySending: 1,
    });
  });

  test('no owners gives zeroes', () => {
    expect(computeBadgeUserStats([], 1, '2021-06-15')).toEqual({
      statMy: 0,
      statThisMonth: 0,
      statMyThisMonth: 0,
      statMyMonthlySending: 0,
    });
  });
});

describe('badge wizard and reward values (wizard/grant_badge.py:16-32)', () => {
  test('a user cannot grant a badge to themself', () => {
    expect(badgeWizardSelfGrantError(1, 1)).toBe('self_grant');
    expect(badgeWizardSelfGrantError(1, 2)).toBeNull();
  });

  test('builds the badge.user values', () => {
    expect(badgeWizardCreateValues(2, 1, 3, 'thanks')).toEqual({
      userId: 2,
      senderId: 1,
      badgeId: 3,
      comment: 'thanks',
    });
    expect(challengeRewardBadgeValues(2, 3, 4)).toEqual({ userId: 2, badgeId: 3, challengeId: 4 });
  });
});
