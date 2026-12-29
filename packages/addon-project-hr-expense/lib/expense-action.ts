// Pure ports of the Odoo 20 project_hr_expense project.project expense actions.
// Source: odoo-old/addons/project_hr_expense/models/project_project.py (pinned
// 67611077d3ee)
//   _get_expense_action          :11-24
//   action_open_project_expenses :26-28
// The _for_xml_id lookup, the translated label, the context read and returning
// the action to the client stay with the caller.

import type { DomainLeaf } from '@odoo/addon-project';

/** One `[False, view_type]` entry of an act_window `views` field. */
export type ActionView = readonly [false, string];

/** The default views of the expense action (:17). */
export const EXPENSE_ACTION_VIEWS: readonly ActionView[] = [
  [false, 'list'],
  [false, 'form'],
  [false, 'kanban'],
  [false, 'graph'],
  [false, 'pivot'],
];

/** The single form view of one expense (:22). */
export const EXPENSE_ACTION_FORM_VIEW: readonly ActionView[] = [[false, 'form']];

export interface ExpenseActionInput {
  /** The `hr_expense.hr_expense_actions_all` action record. */
  readonly action: Readonly<Record<string, unknown>>;
  /** `env._('Expenses')`, translated by the caller. */
  readonly displayName: string;
  /** `self.id`. */
  readonly projectId: bigint;
  /** The `domain` argument; null when omitted. */
  readonly domain: readonly DomainLeaf[] | null;
  /** The `expense_ids` argument; null when omitted. */
  readonly expenseIds: readonly bigint[] | null;
  /** `env.context.get('from_embedded_action', False)`. */
  readonly fromEmbeddedAction: boolean;
}

export interface ExpenseActionValues extends Readonly<Record<string, unknown>> {
  readonly display_name: string;
  readonly views: readonly ActionView[];
  readonly context: { readonly project_id: bigint };
  readonly domain: readonly DomainLeaf[];
  readonly res_id?: bigint;
}

/** `{}` when there is nothing to show (:12-13). */
export type ExpenseAction = ExpenseActionValues | Record<string, never>;

/**
 * `_get_expense_action` (:11-24): the expenses action with the project
 * context, the given domain (or the id domain of the given expenses) and, for
 * one expense outside an embedded action, the single form view and its
 * res_id. Both arguments empty return `{}` (:12-13).
 *
 * Odoo evaluates `len(expense_ids)` when a domain is passed without expense
 * ids outside an embedded action and raises TypeError on None (:21). The port
 * treats a null expense ids as "not one expense" instead of crashing; every
 * real caller passes a domain only from an embedded action, whose context is
 * true (views/project_project_views.xml:8,18).
 */
export function buildExpenseAction(input: ExpenseActionInput): ExpenseAction {
  const domain = input.domain;
  const expenseIds = input.expenseIds;
  if (isEmpty(domain) && isEmpty(expenseIds)) return {};

  const action: Record<string, unknown> = {
    ...input.action,
    display_name: input.displayName,
    views: [...EXPENSE_ACTION_VIEWS],
    context: { project_id: input.projectId },
    domain:
      domain !== null && domain.length > 0
        ? [...domain]
        : [{ field: 'id', operator: 'in', value: [...(expenseIds ?? [])] }],
  };
  if (!input.fromEmbeddedAction && expenseIds?.length === 1) {
    action.views = [...EXPENSE_ACTION_FORM_VIEW];
    action.res_id = expenseIds[0]!;
  }
  return action as ExpenseActionValues;
}

function isEmpty(values: readonly unknown[] | null): boolean {
  return values === null || values.length === 0;
}

/**
 * `action_open_project_expenses` (:26-28): the analytic distribution domain
 * of the project's analytic account ids. `ensure_one` is the caller's single
 * project.
 */
export function buildProjectExpenseDomain(accountIds: readonly bigint[]): DomainLeaf[] {
  return [{ field: 'analytic_distribution', operator: 'in', value: [...accountIds] }];
}

export interface ProjectExpensesActionInput extends Omit<
  ExpenseActionInput,
  'domain' | 'expenseIds'
> {
  /** `self.account_id.ids`; empty when the project has no analytic account. */
  readonly accountIds: readonly bigint[];
}

/**
 * `action_open_project_expenses` (:26-28): `_get_expense_action` with the
 * project account domain and no expense ids.
 */
export function buildProjectExpensesAction(input: ProjectExpensesActionInput): ExpenseAction {
  return buildExpenseAction({
    ...input,
    domain: buildProjectExpenseDomain(input.accountIds),
    expenseIds: null,
  });
}
