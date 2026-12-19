// Pure port of the goal generation of Odoo 20 gamification challenges.
// Source: odoo-old/addons/gamification/models/gamification_challenge.py
//   _generate_goals_from_challenge :361-435
//
// The ORM creates, unlinks and the goal update that follows are out of scope;
// this file decides which goals exist and their initial values.

import { startEndDateForPeriod, type ChallengePeriod } from './challenge';
import { datePart, type DateString } from './dates';
import type { GoalCondition } from './goal';

export interface ChallengeLineRef {
  readonly id: number;
  readonly definitionId: number;
  readonly targetGoal: number;
  readonly condition: GoalCondition;
}

export interface ExistingGoal {
  readonly id: number;
  readonly lineId: number;
  readonly userId: number;
  readonly startDate: string | false;
  readonly endDate: string | false;
}

export interface GoalGenerationInput {
  readonly lines: readonly ChallengeLineRef[];
  readonly participantUserIds: readonly number[];
  readonly existingGoals: readonly ExistingGoal[];
  readonly period: ChallengePeriod;
  readonly startDate: string | false;
  readonly endDate: string | false;
  readonly today: DateString;
  readonly remindUpdateDelay: number;
}

export interface GeneratedGoalValues {
  readonly userId: number;
  readonly definitionId: number;
  readonly lineId: number;
  readonly targetGoal: number;
  readonly state: 'inprogress';
  readonly startDate?: string;
  readonly endDate?: string;
  readonly current: number;
  readonly remindUpdateDelay?: number;
}

export interface GoalGenerationPlan {
  /** Users whose goals for the challenge are unlinked: they no longer match. */
  readonly removeUserIds: readonly number[];
  readonly create: readonly GeneratedGoalValues[];
}

function sameGoalDate(goalDate: string | false, periodDate: string): boolean {
  if (!goalDate) {
    return false;
  }
  return datePart(goalDate) === datePart(periodDate);
}

/**
 * _generate_goals_from_challenge (gamification_challenge.py:361-435): per line
 * and participant without a goal for the period, a goal starts just under
 * ('higher') or over ('lower') the target so the first update computes it.
 * Users holding a goal for the line but no longer participating are removed
 * from the challenge. The Python set iteration order is not preserved; the
 * port keeps the participant input order.
 */
export function planChallengeGoals(input: GoalGenerationInput): GoalGenerationPlan {
  const period = startEndDateForPeriod(input.period, input.today, input.startDate, input.endDate);
  const participant = new Set(input.participantUserIds);
  const removeUserIds = new Set<number>();
  const create: GeneratedGoalValues[] = [];

  for (const line of input.lines) {
    const userWithGoal = new Set(
      input.existingGoals
        .filter(
          (goal) =>
            goal.lineId === line.id &&
            (!period.start || sameGoalDate(goal.startDate, period.start)) &&
            (!period.end || sameGoalDate(goal.endDate, period.end)),
        )
        .map((goal) => goal.userId),
    );
    for (const userId of userWithGoal) {
      if (!participant.has(userId)) {
        removeUserIds.add(userId);
      }
    }
    const base = {
      definitionId: line.definitionId,
      lineId: line.id,
      targetGoal: line.targetGoal,
      state: 'inprogress' as const,
      ...(period.start ? { startDate: period.start } : {}),
      ...(period.end ? { endDate: period.end } : {}),
      current:
        line.condition === 'higher'
          ? Math.min(line.targetGoal - 1, 0)
          : Math.max(line.targetGoal + 1, 0),
      ...(input.remindUpdateDelay ? { remindUpdateDelay: input.remindUpdateDelay } : {}),
    };
    for (const userId of input.participantUserIds) {
      if (!userWithGoal.has(userId)) {
        create.push({ ...base, userId });
      }
    }
  }
  return { removeUserIds: [...removeUserIds], create };
}
