// Pure port of Odoo 20 project_account project.project analytic items action.
// Source: odoo-old/addons/project_account/models/project_project.py (pinned
// 67611077d3ee)
//   action_open_analytic_items :9-18
// The _for_xml_id lookup (:10), the context string parse (:12, literal_eval)
// and opening the window action stay in the caller: the base action and its
// parsed context are inputs.

import type { DomainLeaf } from '@odoo/addon-project';

export interface AnalyticItemsActionInput {
  /** The `analytic.account_analytic_line_action_entries` action record. */
  readonly action: Readonly<Record<string, unknown>>;
  /** `literal_eval(action['context'])`, already parsed by the caller. */
  readonly context: Readonly<Record<string, unknown>>;
  /** `project.account_id`; null when the project has no analytic account. */
  readonly accountId: bigint | null;
  /** `env.context.get('from_embedded_action', False)`. */
  readonly fromEmbeddedAction: boolean;
}

/** The action with its domain replaced and its context merged (:11-17). */
export interface AnalyticItemsActionValues extends Readonly<Record<string, unknown>> {
  readonly domain: readonly DomainLeaf[];
  readonly context: Readonly<Record<string, unknown>>;
}

/**
 * `action_open_analytic_items` (project_project.py:9-18): the analytic entries
 * action restricted to the project's analytic account, with that account
 * prefilled. Odoo reads `self.account_id.id`, which is `False` on an empty
 * many2one, so a project without an analytic account filters on and defaults
 * to `false` here too. The parsed context is merged first; `create` and
 * `default_account_id` override it (:13-17). Odoo mutates the action record's
 * dict in place; the port returns a new object.
 */
export function buildAnalyticItemsAction(
  input: AnalyticItemsActionInput,
): AnalyticItemsActionValues {
  const accountId = input.accountId ?? false;
  return {
    ...input.action,
    domain: [{ field: 'account_id', operator: '=', value: accountId }],
    context: {
      ...input.context,
      create: input.fromEmbeddedAction,
      default_account_id: accountId,
    },
  };
}
