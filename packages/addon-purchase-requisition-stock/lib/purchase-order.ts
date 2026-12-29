// Pure ports of Odoo 20 purchase_requisition_stock purchase.order decisions.
// Source: odoo-old/addons/purchase_requisition_stock/models/purchase.py
//   _onchange_requisition_id          :10-14
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

/**
 * _onchange_requisition_id (purchase.py:10-14): when a requisition is selected,
 * the purchase order takes the requisition's operation type. Without a
 * requisition this addon leaves the current operation type unchanged.
 */
export function applyRequisitionOnchange(input: {
  readonly hasRequisition: boolean;
  readonly requisitionPickingTypeId: bigint | null;
  readonly currentPickingTypeId: bigint | null;
}): bigint | null {
  if (!input.hasRequisition) return input.currentPickingTypeId;
  return input.requisitionPickingTypeId;
}
