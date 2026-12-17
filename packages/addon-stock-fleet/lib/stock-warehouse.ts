// Pure port of the stock_fleet extension of stock.warehouse.
// Source: odoo-old/addons/stock_fleet/models/stock_warehouse.py (pinned
// 67611077d3ee), lines cited per function.

/** The picking-type update values: a dict of dicts keyed by picking type. */
export type PickingTypeUpdateValues = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/**
 * `_get_picking_type_update_values` (stock_warehouse.py:7-23): dispatch
 * management is enabled on the pack type for pick-pack-ship, on the pick type
 * for pick-ship and always on the outgoing and incoming types; for pick-ship
 * and pick-pack-ship the outgoing type links the output stock location as a
 * dock (Odoo `Command.link`, `(4, id)`).
 */
export function computePickingTypeUpdateValues(input: {
  readonly values: PickingTypeUpdateValues;
  readonly deliverySteps: string;
  readonly outputStockLocationId: bigint;
}): Record<string, Record<string, unknown>> {
  const values: Record<string, Record<string, unknown>> = {};
  for (const [key, pickingType] of Object.entries(input.values)) {
    values[key] = { ...pickingType };
  }
  if (input.deliverySteps === 'pick_pack_ship') {
    if (values.pack_type_id) values.pack_type_id.dispatch_management = true;
  } else if (input.deliverySteps === 'pick_ship') {
    if (values.pick_type_id) values.pick_type_id.dispatch_management = true;
  }
  if (values.out_type_id) {
    values.out_type_id.dispatch_management = true;
    if (input.deliverySteps === 'pick_ship' || input.deliverySteps === 'pick_pack_ship') {
      values.out_type_id.dock_ids = [[4, input.outputStockLocationId]];
    }
  }
  if (values.in_type_id) {
    values.in_type_id.dispatch_management = true;
  }
  return values;
}
