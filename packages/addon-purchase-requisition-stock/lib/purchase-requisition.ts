// Pure ports of Odoo 20 purchase_requisition_stock purchase.requisition and
// purchase.requisition.line decisions.
// Source: odoo-old/addons/purchase_requisition_stock/models/purchase_requisition.py
//   _default_picking_type_id          :9-13
//   _prepare_purchase_order_line      :28-31
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface PickingTypeCandidate {
  readonly id: bigint;
  /** warehouse_id.company_id of the picking type (null when no warehouse). */
  readonly warehouseCompanyId: bigint | null;
  readonly code: string;
}

/**
 * _default_picking_type_id (purchase_requisition.py:9-13): the default
 * operation type is the first incoming picking type whose warehouse belongs to
 * the company. The caller performs the search; this returns the matching id.
 */
export function selectDefaultPickingTypeId(input: {
  readonly companyId: bigint;
  readonly candidates: readonly PickingTypeCandidate[];
}): bigint | null {
  const match = input.candidates.find(
    (candidate) =>
      candidate.warehouseCompanyId === input.companyId && candidate.code === 'incoming',
  );
  return match?.id ?? null;
}

/**
 * _default_picking_type_id (purchase_requisition.py:9-13): when no picking
 * type is found, Odoo warns the user to configure a warehouse.
 */
export function needsWarehouseRedirectWarning(pickingTypeId: bigint | null): boolean {
  return pickingTypeId === null;
}

/**
 * _prepare_purchase_order_line (purchase_requisition.py:28-31): a requisition
 * line linked to a downstream move propagates that move to the created purchase
 * order line. Returns the move ids to link (the caller builds the ORM command).
 */
export function prepareRequisitionLineMoveDestIds(moveDestId: bigint | null): readonly bigint[] {
  return moveDestId !== null ? [moveDestId] : [];
}
