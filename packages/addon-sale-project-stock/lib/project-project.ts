// Pure port of Odoo 20 sale_project_stock project.project picking action
// override. Source: odoo-old/addons/sale_project_stock/models/project_project.py
// (pinned 67611077d3ee): _get_picking_action :9-17.
// The super action comes from @odoo/addon-project-stock; reading the user's
// property_warehouse_id stays with the caller.

import type { PickingActionValues } from '@odoo/addon-project-stock';

/** The out_type_id / in_type_id ids of env.user.property_warehouse_id. */
export interface WarehousePickingTypes {
  readonly outTypeId: bigint | false;
  readonly inTypeId: bigint | false;
}

/**
 * _get_picking_action (:12-16): null means no override (no picking type or no
 * property warehouse); false mirrors an empty many2one id in Odoo.
 */
export function selectWarehousePickingTypeId(
  pickingType: string | null,
  warehouse: WarehousePickingTypes | null,
): bigint | false | null {
  if (!pickingType || !warehouse) return null;
  if (pickingType === 'outgoing') return warehouse.outTypeId;
  if (pickingType === 'incoming') return warehouse.inTypeId;
  return null;
}

/**
 * _get_picking_action (:9-17): returns a new action with
 * context.default_picking_type_id set when the user's property warehouse
 * supplies one for an outgoing or incoming picking type.
 */
export function applyWarehouseToPickingAction(
  superAction: PickingActionValues,
  pickingType: string | null,
  warehouse: WarehousePickingTypes | null,
): PickingActionValues {
  const defaultPickingTypeId = selectWarehousePickingTypeId(pickingType, warehouse);
  if (defaultPickingTypeId === null) return superAction;
  return {
    ...superAction,
    context: { ...superAction.context, default_picking_type_id: defaultPickingTypeId },
  };
}
