// Pure port of Odoo 20 project_purchase_stock purchase.order.line extension.
// Source: odoo-old/addons/project_purchase_stock/models/purchase_order_line.py
//   _create_stock_moves :9-17
// Creating the moves and applying with_context to the returned recordset stay
// with the caller; the project propagation decision is a context delta.

export interface StockMoveProjectContextInput {
  /** Whether the super call received a picking (picking != False, :16). */
  readonly hasPicking: boolean;
  /** `picking.project_id`, read only when hasPicking is true. */
  readonly pickingProjectId: bigint | null;
  /** `self.order_id.project_id`, read only when hasPicking is false. */
  readonly orderProjectId: bigint | null;
}

export type StockMoveProjectContextDelta =
  | Readonly<{ readonly project_id: bigint }>
  | Readonly<Record<string, never>>;

/**
 * `_create_stock_moves` (:15-17): the project used while creating the
 * subcontracting resupply is passed to the stock moves via
 * `with_context(project_id=project.id)` when the selected project is set.
 * Returns the context delta to apply; `{}` means the moves keep their context.
 */
export function resolveStockMoveProjectContext(
  input: StockMoveProjectContextInput,
): StockMoveProjectContextDelta {
  const projectId = input.hasPicking ? input.pickingProjectId : input.orderProjectId;
  return projectId !== null && projectId !== 0n ? { project_id: projectId } : {};
}
