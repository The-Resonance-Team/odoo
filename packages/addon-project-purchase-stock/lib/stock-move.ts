// Pure port of Odoo 20 project_purchase_stock stock.move extension.
// Source: odoo-old/addons/project_purchase_stock/models/stock_move.py
//   _get_new_picking_values :9-12
// The super call and the picking creation stay with the caller.

export interface NewPickingProjectInput {
  /** `self.env.context.get('project_id')`; null for a missing/falsy value. */
  readonly contextProjectId: bigint | null;
  /** `self.purchase_line_id.order_id.project_id.id`; null when empty (False). */
  readonly purchaseOrderProjectId: bigint | null;
}

export interface NewPickingValuesInput extends NewPickingProjectInput {
  /** `super()._get_new_picking_values()`. */
  readonly superValues: Readonly<Record<string, unknown>>;
}

/**
 * `_get_new_picking_values` (:12): the picking's project is the context
 * `project_id` or, when that is falsy, the purchase order line's order
 * project. Odoo's empty many2one `.id` is False, represented by null here.
 */
export function resolveNewPickingProjectId(input: NewPickingProjectInput): bigint | null {
  return input.contextProjectId !== null && input.contextProjectId !== 0n
    ? input.contextProjectId
    : input.purchaseOrderProjectId;
}

/**
 * `_get_new_picking_values` (:9-12): the new picking values with `project_id`
 * set from the context or the purchase order. Odoo always writes the key,
 * using `False` when no project applies, and overwrites any super value.
 */
export function buildNewPickingValues(input: NewPickingValuesInput): Record<string, unknown> {
  return {
    ...input.superValues,
    project_id: resolveNewPickingProjectId(input) ?? false,
  };
}
