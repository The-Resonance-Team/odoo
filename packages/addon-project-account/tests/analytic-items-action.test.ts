import { describe, expect, test } from 'bun:test';

import { buildAnalyticItemsAction } from '../index';

// Odoo 20 source: odoo-old/addons/project_account/models/project_project.py.
//   action_open_analytic_items :9-18
// project_account ships no tests at the pin. The action it extends is
// analytic.account_analytic_line_action_entries (analytic/views/
// analytic_line_views.xml:145), whose context is set by account/views/
// account_analytic_line_views.xml:88-96; project_account/views/
// project_project_views.xml:32,43 pass {'from_embedded_action': true}.

const baseAction = {
  id: 42,
  name: 'Analytic Items',
  res_model: 'account.analytic.line',
  view_mode: 'list,kanban,form,graph,pivot',
  type: 'ir.actions.act_window',
};
const baseContext = {
  search_default_group_by_analytic_account: 1,
  search_default_fiscal_date: 1,
  search_default_profit_loss_accounts: 1,
};

describe('buildAnalyticItemsAction (action_open_analytic_items, :9-18)', () => {
  test('the action fields are kept and the domain is the project account (:11)', () => {
    // :11: action['domain'] = [('account_id', '=', self.account_id.id)]
    const action = buildAnalyticItemsAction({
      action: baseAction,
      context: baseContext,
      accountId: 5n,
      fromEmbeddedAction: false,
    });
    expect(action).toMatchObject(baseAction);
    expect(action.domain).toEqual([{ field: 'account_id', operator: '=', value: 5n }]);
  });

  test('the parsed context is merged with the embedded-action create flag (:12-16)', () => {
    // :13-17: {**context, 'create': env.context.get('from_embedded_action', False),
    //          'default_account_id': self.account_id.id}
    const action = buildAnalyticItemsAction({
      action: baseAction,
      context: baseContext,
      accountId: 5n,
      fromEmbeddedAction: true,
    });
    expect(action.context).toEqual({
      ...baseContext,
      create: true,
      default_account_id: 5n,
    });
  });

  test('create is an explicit False outside an embedded action', () => {
    const action = buildAnalyticItemsAction({
      action: baseAction,
      context: {},
      accountId: 5n,
      fromEmbeddedAction: false,
    });
    expect(action.context).toEqual({ create: false, default_account_id: 5n });
  });

  test('the create and account keys override an existing context', () => {
    const action = buildAnalyticItemsAction({
      action: baseAction,
      context: { create: true, default_account_id: 1n, keep: 'me' },
      accountId: 5n,
      fromEmbeddedAction: false,
    });
    expect(action.context).toEqual({ create: false, default_account_id: 5n, keep: 'me' });
  });

  test('an empty project account stays False, like an empty many2one id', () => {
    const action = buildAnalyticItemsAction({
      action: baseAction,
      context: {},
      accountId: null,
      fromEmbeddedAction: false,
    });
    expect(action.domain).toEqual([{ field: 'account_id', operator: '=', value: false }]);
    expect(action.context.default_account_id).toBe(false);
  });

  test('the base action and context are not mutated', () => {
    const action = { ...baseAction };
    const context = { ...baseContext };
    buildAnalyticItemsAction({ action, context, accountId: 5n, fromEmbeddedAction: true });
    expect(action).toEqual(baseAction);
    expect(context).toEqual(baseContext);
  });

  test('each call returns a fresh domain array', () => {
    const first = buildAnalyticItemsAction({
      action: baseAction,
      context: {},
      accountId: 5n,
      fromEmbeddedAction: false,
    });
    const second = buildAnalyticItemsAction({
      action: baseAction,
      context: {},
      accountId: 5n,
      fromEmbeddedAction: false,
    });
    expect(first.domain).not.toBe(second.domain);
  });
});
