// Pure ports of the challenge reward decisions of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/gamification_challenge.py
//   _check_challenge_reward :654-745
//   _get_topN_users        :747-802
//
// The ORM searches, the badge creation and the chatter messages are out of
// scope; this file decides which badge each user gets.

import { challengeEnded, type ChallengePeriod } from './challenge';
import { computeTopNUsers, MAX_VISIBILITY_RANKING, type Challenger } from './challenge-ranking';
import type { DateString } from './dates';

export interface ChallengeRewardInput {
  readonly period: ChallengePeriod;
  readonly startDate: string | false;
  readonly endDate: string | false;
  readonly today: DateString;
  readonly force?: boolean;
  readonly rewardId?: number | false;
  readonly rewardRealtime: boolean;
  readonly rewardFailure: boolean;
  readonly rewardFirstId?: number | false;
  readonly rewardSecondId?: number | false;
  readonly rewardThirdId?: number | false;
  readonly lineCount: number;
  /** The reached goals grouped per user for the challenge and period end date. */
  readonly reachedGoalsByUser: readonly {
    readonly userId: number;
    readonly reachedCount: number;
  }[];
  /** Existing badge grants, for the realtime duplicate guard. */
  readonly grantedBadgeCounts: readonly {
    readonly userId: number;
    readonly badgeId: number;
    readonly count: number;
  }[];
  /** The challenge participants with their period goals, for the top ranking. */
  readonly challengers: readonly Challenger[];
}

export interface ChallengeRewardPlan {
  readonly ended: boolean;
  readonly successRewards: readonly { readonly userId: number; readonly badgeId: number }[];
  readonly rankedRewards: readonly {
    readonly rank: 1 | 2 | 3;
    readonly userId: number;
    readonly badgeId: number;
  }[];
  readonly rewardedUserIds: readonly number[];
  /** Odoo's "nobody succeeded" chatter line condition. */
  readonly nobodySucceeded: boolean;
  /** Odoo's "nobody reached the special badges" chatter line condition. */
  readonly nobodyForSpecialReward: boolean;
}

/**
 * _check_challenge_reward (gamification_challenge.py:654-745): every user
 * whose reached goal count equals the number of lines gets the success badge
 * once the challenge ended or immediately when `reward_realtime` (skipping a
 * badge the user already got from this challenge); the top three get the
 * special badges when the challenge ended. The writes and messages are the
 * caller's.
 */
export function planChallengeRewards(input: ChallengeRewardInput): ChallengeRewardPlan {
  const ended = challengeEnded(
    input.period,
    input.startDate,
    input.endDate,
    input.today,
    input.force,
  );
  const successRewards: { userId: number; badgeId: number }[] = [];
  const rewardedUserIds = new Set<number>();

  if (input.rewardId && (ended || input.rewardRealtime)) {
    for (const { userId, reachedCount } of input.reachedGoalsByUser) {
      if (reachedCount !== input.lineCount) {
        continue;
      }
      if (input.rewardRealtime) {
        const alreadyGranted =
          input.grantedBadgeCounts.find(
            (grant) => grant.userId === userId && grant.badgeId === input.rewardId,
          )?.count ?? 0;
        if (alreadyGranted > 0) {
          continue;
        }
      }
      successRewards.push({ userId, badgeId: input.rewardId });
      rewardedUserIds.add(userId);
    }
  }

  const rankedRewards: { rank: 1 | 2 | 3; userId: number; badgeId: number }[] = [];
  let nobodyForSpecialReward = false;
  if (ended && input.rewardFirstId) {
    const [first, second, third] = computeTopNUsers(
      input.challengers,
      MAX_VISIBILITY_RANKING,
      input.rewardFailure,
    );
    if (first) {
      rankedRewards.push({ rank: 1, userId: first, badgeId: input.rewardFirstId });
    } else {
      nobodyForSpecialReward = true;
    }
    if (second && input.rewardSecondId) {
      rankedRewards.push({ rank: 2, userId: second, badgeId: input.rewardSecondId });
    }
    if (third && input.rewardThirdId) {
      rankedRewards.push({ rank: 3, userId: third, badgeId: input.rewardThirdId });
    }
  }

  return {
    ended,
    successRewards,
    rankedRewards,
    rewardedUserIds: [...rewardedUserIds],
    nobodySucceeded: ended && successRewards.length === 0,
    nobodyForSpecialReward,
  };
}
