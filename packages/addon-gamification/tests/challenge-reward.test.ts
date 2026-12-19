import { describe, expect, test } from 'bun:test';

import { planChallengeRewards, type ChallengeRewardInput, type Challenger } from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/gamification_challenge.py
// (_check_challenge_reward :654-745).

const TODAY = '2021-06-15';

function challenger(userId: number, reached: boolean): Challenger {
  return {
    userId,
    goals: [
      {
        state: reached ? 'reached' : 'inprogress',
        condition: 'higher',
        current: reached ? 10 : 4,
        targetGoal: 10,
      },
    ],
  };
}

function rewardInput(overrides: Partial<ChallengeRewardInput> = {}): ChallengeRewardInput {
  return {
    period: 'once',
    startDate: false,
    endDate: '2021-06-14',
    today: TODAY,
    rewardId: 10,
    rewardRealtime: false,
    rewardFailure: false,
    rewardFirstId: false,
    rewardSecondId: false,
    rewardThirdId: false,
    lineCount: 2,
    reachedGoalsByUser: [],
    grantedBadgeCounts: [],
    challengers: [],
    ...overrides,
  };
}

describe('planChallengeRewards success rewards (gamification_challenge.py:654-745)', () => {
  test('grants the badge to users who reached every goal once ended', () => {
    const plan = planChallengeRewards(
      rewardInput({
        reachedGoalsByUser: [
          { userId: 1, reachedCount: 2 },
          { userId: 2, reachedCount: 1 },
        ],
      }),
    );
    expect(plan.ended).toBe(true);
    expect(plan.successRewards).toEqual([{ userId: 1, badgeId: 10 }]);
    expect(plan.rewardedUserIds).toEqual([1]);
    expect(plan.nobodySucceeded).toBe(false);
  });

  test('reports nobody succeeded when no user reached every goal', () => {
    const plan = planChallengeRewards(
      rewardInput({ reachedGoalsByUser: [{ userId: 2, reachedCount: 1 }] }),
    );
    expect(plan.successRewards).toEqual([]);
    expect(plan.nobodySucceeded).toBe(true);
  });

  test('a realtime challenge rewards before its end date', () => {
    const plan = planChallengeRewards(
      rewardInput({
        endDate: '2021-06-30',
        rewardRealtime: true,
        reachedGoalsByUser: [{ userId: 1, reachedCount: 2 }],
      }),
    );
    expect(plan.ended).toBe(false);
    expect(plan.successRewards).toEqual([{ userId: 1, badgeId: 10 }]);
    expect(plan.nobodySucceeded).toBe(false);
  });

  test('a realtime reward skips a badge the user already got', () => {
    const plan = planChallengeRewards(
      rewardInput({
        rewardRealtime: true,
        reachedGoalsByUser: [{ userId: 1, reachedCount: 2 }],
        grantedBadgeCounts: [{ userId: 1, badgeId: 10, count: 1 }],
      }),
    );
    expect(plan.successRewards).toEqual([]);
  });

  test('a non-realtime reward does not check the duplicates', () => {
    const plan = planChallengeRewards(
      rewardInput({
        reachedGoalsByUser: [{ userId: 1, reachedCount: 2 }],
        grantedBadgeCounts: [{ userId: 1, badgeId: 10, count: 1 }],
      }),
    );
    expect(plan.successRewards).toEqual([{ userId: 1, badgeId: 10 }]);
  });

  test('no reward badge means no success reward', () => {
    const plan = planChallengeRewards(
      rewardInput({ rewardId: false, reachedGoalsByUser: [{ userId: 1, reachedCount: 2 }] }),
    );
    expect(plan.successRewards).toEqual([]);
  });
});

describe('planChallengeRewards ranking rewards (gamification_challenge.py:654-745)', () => {
  const challengers = [challenger(1, true), challenger(2, true), challenger(3, false)];

  test('rewards the top three when ended', () => {
    const plan = planChallengeRewards(
      rewardInput({ rewardFirstId: 20, rewardSecondId: 21, rewardThirdId: 22, challengers }),
    );
    expect(plan.rankedRewards).toEqual([
      { rank: 1, userId: 1, badgeId: 20 },
      { rank: 2, userId: 2, badgeId: 21 },
    ]);
    expect(plan.nobodyForSpecialReward).toBe(false);
  });

  test('reward failure lets unsuccessful users in', () => {
    const plan = planChallengeRewards(
      rewardInput({
        rewardFirstId: 20,
        rewardSecondId: 21,
        rewardThirdId: 22,
        rewardFailure: true,
        challengers,
      }),
    );
    expect(plan.rankedRewards.map((reward) => reward.userId)).toEqual([1, 2, 3]);
  });

  test('notifies when nobody reached the special badges', () => {
    const plan = planChallengeRewards(
      rewardInput({
        rewardFirstId: 20,
        rewardRealtime: true,
        endDate: '2021-06-30',
        challengers,
      }),
    );
    expect(plan.rankedRewards).toEqual([]);
    expect(plan.nobodyForSpecialReward).toBe(false);
    const ended = planChallengeRewards(rewardInput({ rewardFirstId: 20, challengers: [] }));
    expect(ended.rankedRewards).toEqual([]);
    expect(ended.nobodyForSpecialReward).toBe(true);
  });

  test('no special reward is planned before the end', () => {
    const plan = planChallengeRewards(
      rewardInput({
        rewardFirstId: 20,
        rewardRealtime: true,
        endDate: '2021-06-30',
        challengers,
      }),
    );
    expect(plan.rankedRewards).toEqual([]);
  });

  test('force ends the challenge', () => {
    const plan = planChallengeRewards(
      rewardInput({ force: true, rewardFirstId: 20, endDate: '2021-06-30', challengers }),
    );
    expect(plan.ended).toBe(true);
    expect(plan.rankedRewards).toHaveLength(1);
  });
});
