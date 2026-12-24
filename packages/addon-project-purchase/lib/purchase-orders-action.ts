// Pure port of Odoo 20 project_purchase project purchase order action.
// Source: odoo-old/addons/project_purchase/models/project_project.py
// (pinned 67611077d3ee)
//   action_open_project_purchase_orders :43-57
// The search, the `_for_xml_id` action lookup and opening the action stay in
// the caller: the searched order ids and the base action are inputs.

import type { DomainLeaf } from '@odoo/addon-project';

/** The OR of the two leaves of the line search (:44-48). */
export interface PurchaseOrderLineDomain {
  readonly op: 'or';
  readonly operands: readonly [DomainLeaf, DomainLeaf];
}

/**
 * The `purchase.order.line` search domain (:44-48): lines whose distribution
 * mentions one of the project's analytic accounts, or whose order is the
 * project. Odoo's prefix `'|'` domain becomes an OR tree; the ORM evaluation
 * (including the analytic distribution search override) stays in the caller.
 */
export function buildProjectPurchaseOrderLineDomain(
  accountIds: readonly bigint[],
  projectId: bigint,
): PurchaseOrderLineDomain {
  return {
    op: 'or',
    operands: [
      { field: 'analytic_distribution', operator: 'in', value: accountIds },
      { field: 'order_id.project_id', operator: '=', value: projectId },
    ],
  };
}

export interface ProjectPurchaseOrdersActionInput {
  /** The `purchase.purchase_form_action` values. */
  readonly action: Readonly<Record<string, unknown>>;
  readonly projectId: bigint;
  /** `search(domain).order_id.ids`: distinct order ids in search order. */
  readonly purchaseOrderIds: readonly bigint[];
  /** `env.context.get('from_embedded_action', False)`. */
  readonly fromEmbeddedAction: boolean;
}

export interface ProjectPurchaseOrdersActionValues extends Readonly<Record<string, unknown>> {
  readonly domain: readonly DomainLeaf[];
  readonly context: Readonly<Record<string, unknown>>;
  readonly views?: readonly (readonly [false, 'form'])[];
  readonly res_id?: bigint;
}

/**
 * `action_open_project_purchase_orders` (:43-57): the purchase form action
 * restricted to the searched orders with the project as default context, and
 * opened directly on the single order's form unless it comes from an embedded
 * action. The base context is replaced, not merged (:52), like Odoo.
 */
export function buildProjectPurchaseOrdersAction(
  input: ProjectPurchaseOrdersActionInput,
): ProjectPurchaseOrdersActionValues {
  const action: ProjectPurchaseOrdersActionValues = {
    ...input.action,
    domain: [{ field: 'id', operator: 'in', value: [...input.purchaseOrderIds] }],
    context: { default_project_id: input.projectId },
  };
  if (input.purchaseOrderIds.length === 1 && !input.fromEmbeddedAction) {
    const views: readonly (readonly [false, 'form'])[] = [[false, 'form']];
    return { ...action, views, res_id: input.purchaseOrderIds[0] };
  }
  return action;
}
