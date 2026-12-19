// Pure ports of the goal computes and write decisions of Odoo 20
// gamification.
// Source: odoo-old/addons/gamification/models/gamification_goal.py
//   _compute_color       :66-75
//   _get_completion      :77-89
//   _check_remind_delay  :91-114
//   _get_write_values    :116-133
//   get_action           :300-337 (the wizard action)
//
// The ORM updates, the mail sends and the Python code evaluation are out of
// scope.

import { daysBetween, type DateString } from './dates';
import { pythonRound } from './python';

export type GoalState = 'draft' | 'inprogress' | 'reached' | 'failed' | 'canceled';
export type GoalCondition = 'higher' | 'lower';

/**
 * _get_completion (gamification_goal.py:77-89): a 'higher' goal is a
 * percentage capped at 100 (0 for a zero target), a 'lower' goal is binary
 * 100 while below the target and 0 after. Odoo rounds with CPython
 * `round(..., 2)`.
 */
export function computeCompleteness(
  current: number,
  targetGoal: number,
  condition: GoalCondition,
): number {
  if (condition === 'higher') {
    if (current >= targetGoal) {
      return 100.0;
    }
    return targetGoal ? pythonRound((100.0 * current) / targetGoal, 2) : 0;
  }
  if (current < targetGoal) {
    return 100.0;
  }
  return 0.0;
}

/**
 * _compute_color (gamification_goal.py:66-75): 2 when a failed goal is past
 * its end date, 5 when a reached one is, else 0. The end date and last update
 * are ISO date strings, as Odoo Date fields are.
 */
export function computeGoalColor(
  endDate: DateString | false,
  lastUpdate: DateString | false,
  state: GoalState,
): 0 | 2 | 5 {
  if (endDate && lastUpdate && endDate < lastUpdate) {
    if (state === 'failed') {
      return 2;
    }
    if (state === 'reached') {
      return 5;
    }
  }
  return 0;
}

export interface GoalWriteInput {
  readonly current: number;
  readonly targetGoal: number;
  readonly condition: GoalCondition;
  readonly endDate: DateString | false;
}

export interface GoalWriteValues {
  readonly current?: number;
  readonly state?: GoalState;
  readonly closed?: boolean;
}

/**
 * _get_write_values (gamification_goal.py:116-133): an unchanged value writes
 * nothing; a reached target sets 'reached' (the goal stays open); otherwise a
 * passed end date fails and closes it.
 */
export function goalWriteValues(
  goal: GoalWriteInput,
  newValue: number,
  today: DateString,
): GoalWriteValues {
  if (newValue === goal.current) {
    return {};
  }
  const result: { current?: number; state?: GoalState; closed?: boolean } = { current: newValue };
  if (
    (goal.condition === 'higher' && newValue >= goal.targetGoal) ||
    (goal.condition === 'lower' && newValue <= goal.targetGoal)
  ) {
    result.state = 'reached';
  } else if (goal.endDate && today > goal.endDate) {
    result.state = 'failed';
    result.closed = true;
  }
  return result;
}

/**
 * The date branch of _check_remind_delay (gamification_goal.py:91-114): a
 * reminder is due when the delay is set, a last update exists and the last
 * update is at least the delay in days ago. The mail itself is out of scope.
 */
export function remindDelayWriteValues(
  remindUpdateDelay: number,
  lastUpdate: DateString | false,
  today: DateString,
): { readonly toUpdate: true } | Record<string, never> {
  if (!remindUpdateDelay || !lastUpdate) {
    return {};
  }
  if (daysBetween(lastUpdate, today) < remindUpdateDelay) {
    return {};
  }
  return { toUpdate: true };
}

/**
 * The guard of `write` (gamification_goal.py:282-299): a started goal cannot
 * change its definition or its user.
 */
export function goalWriteError(
  state: GoalState,
  changed: { readonly definitionId?: boolean; readonly userId?: boolean },
): 'cannot_modify_started_goal' | null {
  if (state !== 'draft' && (changed.definitionId || changed.userId)) {
    return 'cannot_modify_started_goal';
  }
  return null;
}

/**
 * The report branch of `write` (gamification_goal.py:282-299): a non-zero
 * current value on an 'onchange' challenge reports progress, unless the write
 * comes from a goal creation.
 */
export function shouldReportGoalProgress(
  current: number | false | undefined,
  noRemindGoal: boolean,
  reportFrequency: 'never' | 'onchange' | 'daily' | 'weekly' | 'monthly' | 'yearly' | false,
): boolean {
  return Boolean(current) && !noRemindGoal && reportFrequency === 'onchange';
}

export interface ManualGoalAction {
  readonly name: string;
  readonly id: number;
  readonly type: 'ir.actions.act_window';
  readonly views: readonly (readonly [false, 'form'])[];
  readonly target: 'new';
  readonly context: { readonly defaultGoalId: number; readonly defaultCurrent: number };
  readonly resModel: 'gamification.goal.wizard';
}

/**
 * get_action (gamification_goal.py:300-337) for a manual goal: the wizard
 * action that updates the current value.
 */
export function manualGoalAction(
  goalId: number,
  definitionName: string,
  current: number,
): ManualGoalAction {
  return {
    name: `Update ${definitionName}`,
    id: goalId,
    type: 'ir.actions.act_window',
    views: [[false, 'form']],
    target: 'new',
    context: { defaultGoalId: goalId, defaultCurrent: current },
    resModel: 'gamification.goal.wizard',
  };
}

/**
 * get_action (:300-337) view filter: keep only form views, or every view when
 * there is no form view.
 */
export function filterFormViews<V extends readonly [number | false, string]>(
  views: readonly V[],
): readonly V[] {
  const formViews = views.filter(([, mode]) => mode === 'form');
  return formViews.length > 0 ? formViews : views;
}
