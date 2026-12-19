// Pure action and context builders of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/
//   gamification_challenge.py action_view_users :353-359
//   res_users.py action_karma_report            :387-400
//   gamification_goal.py get_action             :300-337

import { filterFormViews, type ManualGoalAction } from './goal';

export interface UsersAction {
  readonly type: 'ir.actions.act_window';
  /** The xml id of the users action the ORM would load. */
  readonly xmlId: 'base.action_res_users';
  readonly domain: readonly (readonly ['id', 'in', readonly number[]])[];
}

/** action_view_users (gamification_challenge.py:353-359). */
export function challengeUsersAction(userIds: readonly number[]): UsersAction {
  return {
    type: 'ir.actions.act_window',
    xmlId: 'base.action_res_users',
    domain: [['id', 'in', [...userIds]]],
  };
}

export interface KarmaReportAction {
  readonly name: 'Karma Updates';
  readonly resModel: 'gamification.karma.tracking';
  readonly target: 'current';
  readonly type: 'ir.actions.act_window';
  readonly viewMode: 'list';
  readonly context: { readonly defaultUserId: number; readonly searchDefaultUserId: number };
}

/** action_karma_report (res_users.py:387-400). */
export function karmaReportAction(userId: number): KarmaReportAction {
  return {
    name: 'Karma Updates',
    resModel: 'gamification.karma.tracking',
    target: 'current',
    type: 'ir.actions.act_window',
    viewMode: 'list',
    context: { defaultUserId: userId, searchDefaultUserId: userId },
  };
}

export interface GoalDefinitionAction {
  readonly action: unknown;
  readonly resId?: number;
  readonly views?: readonly (readonly [number | false, string])[];
}

/**
 * get_action (gamification_goal.py:300-337) for a definition action: the
 * action is read from the ORM and, when the definition has an id field, its
 * resolved res_id is set and only form views are kept (all views when there is
 * no form view). The read and the safe_eval are the caller's.
 */
export function goalDefinitionAction(
  action: unknown,
  resIdFieldValue: number | false,
  views: readonly (readonly [number | false, string])[],
): GoalDefinitionAction {
  if (resIdFieldValue === false) {
    return { action };
  }
  return { action, resId: resIdFieldValue, views: filterFormViews(views) };
}

export type { ManualGoalAction };
