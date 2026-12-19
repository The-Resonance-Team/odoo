import { describe, expect, test } from 'bun:test';

import {
  challengeUsersAction,
  goalDefinitionAction,
  karmaReportAction,
  type GoalDefinitionAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/
// gamification_challenge.py:353-359, res_users.py:387-400, gamification_goal.py:300-337.

describe('action builders', () => {
  test('challenge users action', () => {
    expect(challengeUsersAction([1, 2])).toEqual({
      type: 'ir.actions.act_window',
      xmlId: 'base.action_res_users',
      domain: [['id', 'in', [1, 2]]],
    });
  });

  test('karma report action', () => {
    expect(karmaReportAction(5)).toEqual({
      name: 'Karma Updates',
      resModel: 'gamification.karma.tracking',
      target: 'current',
      type: 'ir.actions.act_window',
      viewMode: 'list',
      context: { defaultUserId: 5, searchDefaultUserId: 5 },
    });
  });

  test('a definition action keeps the form views when a res id exists', () => {
    const action = { id: 1, name: 'Open' };
    const plain: GoalDefinitionAction = goalDefinitionAction(action, false, [[1, 'list']]);
    expect(plain).toEqual({ action });
    expect(
      goalDefinitionAction(action, 42, [
        [1, 'list'],
        [2, 'form'],
      ]),
    ).toEqual({ action, resId: 42, views: [[2, 'form']] });
  });
});
