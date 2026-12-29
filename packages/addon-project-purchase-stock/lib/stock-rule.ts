// Pure ports of Odoo 20 project_purchase_stock stock.rule extensions.
// Source: odoo-old/addons/project_purchase_stock/models/stock_rule.py
//   _prepare_purchase_order :9-15
//   _make_po_get_domain     :17-20
// The super calls, the ORM search and the purchase order creation stay with
// the caller; DomainLeaf is the shared domain shape from addon-project.

import type { DomainLeaf } from '@odoo/addon-project';

export interface PurchaseOrderProjectInput {
  /** `super()._prepare_purchase_order(company_id, origins, values)`. */
  readonly superValues: Readonly<Record<string, unknown>>;
  /** `values`: procurement value dicts; only `values[0]` is read (:11). */
  readonly values: readonly Readonly<Record<string, unknown>>[];
  /** `self.env.context.get('project_id')`; null when absent or falsy. */
  readonly contextProjectId: bigint | null;
}

export interface PurchaseOrderDomainInput {
  /** `super()._make_po_get_domain(company_id, values, partner)`. */
  readonly superDomain: readonly DomainLeaf[];
  /** `values`: the procurement value dict with an optional `project_id`. */
  readonly values: Readonly<{ readonly projectId?: bigint | null }>;
}

function truthyId(value: unknown): bigint | null {
  return typeof value === 'bigint' && value !== 0n ? value : null;
}

/**
 * `_prepare_purchase_order` (:9-15): `values[0]['project_id']` takes priority
 * over the context `project_id` when passed to the purchase order creation.
 * When neither is set the super values are returned unchanged (no key added).
 */
export function preparePurchaseOrderProjectValues(
  input: PurchaseOrderProjectInput,
): Record<string, unknown> {
  const projectId = truthyId(input.values[0]?.project_id) ?? input.contextProjectId;
  if (projectId === null) return { ...input.superValues };
  return { ...input.superValues, project_id: projectId };
}

/**
 * `_make_po_get_domain` (:17-20): an existing PO is only a merge candidate for
 * this procurement when its `project_id` matches `values.get('project_id',
 * False)`. Odoo appends the leaf to the super domain; domain evaluation stays
 * with the ORM/caller.
 */
export function addProjectToPurchaseOrderDomain(input: PurchaseOrderDomainInput): DomainLeaf[] {
  return [
    ...input.superDomain,
    { field: 'project_id', operator: '=', value: input.values.projectId ?? false },
  ];
}
