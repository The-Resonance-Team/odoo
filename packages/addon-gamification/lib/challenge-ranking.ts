// Pure ports of the challenge ranking and serialization of Odoo 20
// gamification.
// Source: odoo-old/addons/gamification/models/gamification_challenge.py
//   MAX_VISIBILITY_RANKING                :17
//   _get_serialized_challenge_lines       :437-582
//   _get_topN_users                      :747-802
//
// The records are plain values; the ORM searches that feed them are out of
// scope. Goal ids are database ids, so they order numerically.

import { startEndDateForPeriod } from './challenge';
import { datePart, type DateString } from './dates';
import type { GoalState } from './goal';

export type GoalCondition = 'higher' | 'lower';
export type ChallengeVisibilityMode = 'personal' | 'ranking';
export type GoalComputationMode = 'manually' | 'count' | 'sum' | 'python';
export type GoalDisplayMode = 'progress' | 'boolean';

/** `MAX_VISIBILITY_RANKING`: the ranking display size. */
export const MAX_VISIBILITY_RANKING = 3;

export interface ChallengeLineDefinition {
  readonly name: string;
  readonly description: string | false;
  readonly condition: GoalCondition;
  readonly computationMode: GoalComputationMode;
  readonly monetary: boolean;
  readonly suffix: string | false;
  readonly displayMode: GoalDisplayMode;
  /** `bool(definition.action_id)`. */
  readonly hasAction: boolean;
}

export interface ChallengeLine {
  readonly id: number;
  readonly definition: ChallengeLineDefinition;
  readonly targetGoal: number;
}

export interface ChallengeGoal {
  readonly id: number;
  readonly lineId: number;
  readonly userId: number;
  readonly userName: string;
  readonly state: GoalState;
  readonly current: number;
  readonly completeness: number;
  readonly startDate: string | false;
  readonly endDate: string | false;
  readonly definitionCondition: GoalCondition;
}

export interface RankingGoal {
  readonly state: GoalState;
  readonly condition: GoalCondition;
  readonly current: number;
  readonly targetGoal: number;
}

export interface Challenger {
  readonly userId: number;
  readonly goals: readonly RankingGoal[];
}

export interface SerializedPersonalLine {
  readonly visibilityMode: 'personal';
  readonly id: number;
  readonly name: string;
  readonly description: string | false;
  readonly condition: GoalCondition;
  readonly computationMode: GoalComputationMode;
  readonly monetary: boolean;
  readonly suffix: string | false;
  readonly action: boolean;
  readonly displayMode: GoalDisplayMode;
  readonly target: number;
  readonly current: number;
  readonly completeness: number;
  readonly state: GoalState;
}

export interface SerializedRankingGoal {
  readonly id: number | false;
  readonly userId: number | false;
  readonly name: string;
  readonly rank: number;
  readonly current: number;
  readonly completeness: number;
  readonly state: GoalState | false;
}

export interface SerializedRankingLine {
  readonly visibilityMode: 'ranking';
  readonly name: string;
  readonly description: string | false;
  readonly condition: GoalCondition;
  readonly computationMode: GoalComputationMode;
  readonly monetary: boolean;
  readonly suffix: string | false;
  readonly action: boolean;
  readonly displayMode: GoalDisplayMode;
  readonly target: number;
  readonly ownGoalId: number | false;
  readonly goals: readonly SerializedRankingGoal[];
}

export type SerializedChallengeLine = SerializedPersonalLine | SerializedRankingLine;

export interface SerializeChallengeLinesOptions {
  readonly today: DateString;
  readonly period: 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  readonly visibilityMode: ChallengeVisibilityMode;
  /** Required for the personal visibility mode. */
  readonly userId?: number | false;
  /** `restrict_goals.ids`; a non-empty list wins over the period dates. */
  readonly restrictGoalIds?: readonly number[] | false;
  /** `restrict_top`: keep goals up to this rank (strictly greater ranks are dropped) and the user's own goal. */
  readonly restrictTop?: number;
}

/**
 * The ranking sort of _get_serialized_challenge_lines (:520-524): completeness
 * descending, then current descending for a 'higher' goal or ascending for a
 * 'lower' one. Python's sort is stable; Array.prototype.sort is too.
 */
export function sortRankingGoals(goals: readonly ChallengeGoal[]): ChallengeGoal[] {
  return [...goals].sort((left, right) => {
    if (right.completeness !== left.completeness) {
      return right.completeness - left.completeness;
    }
    return left.definitionCondition === 'higher'
      ? right.current - left.current
      : left.current - right.current;
  });
}

/**
 * _get_topN_users (gamification_challenge.py:747-802): rank challengers by
 * every goal reached, then by total completeness, keep the fully successful
 * prefix unless `rewardFailure`, and pad with false to exactly `n` entries.
 */
export function computeTopNUsers(
  challengers: readonly Challenger[],
  n: number,
  rewardFailure: boolean,
): readonly (number | false)[] {
  const scored = challengers.map((challenger) => {
    let allReached = true;
    let totalCompleteness = 0;
    for (const goal of challenger.goals) {
      if (goal.state !== 'reached') {
        allReached = false;
      }
      if (goal.condition === 'higher') {
        totalCompleteness += goal.targetGoal ? (100.0 * goal.current) / goal.targetGoal : 0;
      } else if (goal.state === 'reached') {
        totalCompleteness += 100;
      }
    }
    return { userId: challenger.userId, allReached, totalCompleteness };
  });
  scored.sort(
    (left, right) =>
      Number(right.allReached) - Number(left.allReached) ||
      right.totalCompleteness - left.totalCompleteness,
  );
  const kept = rewardFailure ? scored : takeWhile(scored, (entry) => entry.allReached);
  const result: (number | false)[] = [];
  for (let index = 0; index < n; index += 1) {
    result.push(kept[index]?.userId ?? false);
  }
  return result;
}

function takeWhile<T>(values: readonly T[], predicate: (value: T) => boolean): T[] {
  const result: T[] = [];
  for (const value of values) {
    if (!predicate(value)) return result;
    result.push(value);
  }
  return result;
}

function sameDay(left: string | false, right: string | false): boolean {
  if (!left || !right) {
    return false;
  }
  return datePart(left) === datePart(right);
}

/**
 * _get_serialized_challenge_lines (gamification_challenge.py:437-582): the
 * per-line progress of a challenge. Goals must be in the model's search order
 * for the personal mode (Odoo takes the first match); the ranking mode orders
 * them by id itself. Odoo assigns the tuple `(False,)` to `own_goal_id` by a
 * trailing-comma typo (:515); the port uses false.
 */
export function serializeChallengeLines(
  lines: readonly ChallengeLine[],
  goals: readonly ChallengeGoal[],
  options: SerializeChallengeLinesOptions,
): SerializedChallengeLine[] {
  const { visibilityMode, userId } = options;
  if (visibilityMode === 'personal' && !userId) {
    throw new Error('Retrieving progress for personal challenge without user information');
  }
  const period = startEndDateForPeriod(options.period, options.today);
  const result: SerializedChallengeLine[] = [];

  for (const line of lines) {
    const lineGoals = goals.filter((goal) => {
      if (goal.lineId !== line.id || goal.state === 'draft') {
        return false;
      }
      if (options.restrictGoalIds && options.restrictGoalIds.length > 0) {
        return options.restrictGoalIds.includes(goal.id);
      }
      if (period.start && !sameDay(goal.startDate, period.start)) {
        return false;
      }
      if (period.end && !sameDay(goal.endDate, period.end)) {
        return false;
      }
      return true;
    });
    const common = {
      name: line.definition.name,
      description: line.definition.description,
      condition: line.definition.condition,
      computationMode: line.definition.computationMode,
      monetary: line.definition.monetary,
      suffix: line.definition.suffix,
      action: line.definition.hasAction,
      displayMode: line.definition.displayMode,
      target: line.targetGoal,
    };

    if (visibilityMode === 'personal') {
      const goal = lineGoals.find((candidate) => candidate.userId === userId);
      if (!goal) {
        continue;
      }
      if (goal.state !== 'reached') {
        return [];
      }
      result.push({
        visibilityMode,
        ...common,
        id: goal.id,
        current: goal.current,
        completeness: goal.completeness,
        state: goal.state,
      });
      continue;
    }

    const byId = [...lineGoals].sort((left, right) => left.id - right.id);
    if (byId.length === 0) {
      continue;
    }
    let ownGoalId: number | false = false;
    const serializedGoals: SerializedRankingGoal[] = [];
    sortRankingGoals(byId).forEach((goal, rank) => {
      if (userId && goal.userId === userId) {
        ownGoalId = goal.id;
      } else if (options.restrictTop && rank > options.restrictTop) {
        return;
      }
      serializedGoals.push({
        id: goal.id,
        userId: goal.userId,
        name: goal.userName,
        rank,
        current: goal.current,
        completeness: goal.completeness,
        state: goal.state,
      });
    });
    if (byId.length < MAX_VISIBILITY_RANKING) {
      for (let rank = byId.length; rank < MAX_VISIBILITY_RANKING; rank += 1) {
        serializedGoals.push({
          id: false,
          userId: false,
          name: '',
          rank,
          current: 0,
          completeness: 0,
          state: false,
        });
      }
    }
    result.push({ visibilityMode, ...common, ownGoalId, goals: serializedGoals });
  }
  return result;
}
