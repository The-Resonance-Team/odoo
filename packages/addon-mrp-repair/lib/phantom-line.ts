// Pure port of Odoo 20 mrp_repair phantom BoM explosion value shaping.
// Source: odoo-old/addons/mrp_repair/models/repair.py (pinned 67611077d3ee):
//   action_explode                :21-33
// and models/stock_move.py:
//   _prepare_phantom_line_vals   :9-20
//   _prepare_phantom_move_values :1-6 (stock_move.py in mrp_repair)
// Recordsets, BoM search/explode, unlink and create stay in the caller.

export interface PhantomLineSelf {
  readonly repairId: bigint;
  readonly repairLineType: string;
  readonly priceUnit: number;
  readonly locationId: bigint;
  readonly locationDestId: bigint;
}

export interface PhantomLineVals {
  readonly repair_id: bigint;
  readonly repair_line_type: string;
  readonly product_id: bigint;
  readonly price_unit: number;
  readonly product_uom_qty: number;
  readonly location_id: bigint;
  readonly location_dest_id: bigint;
  readonly state: 'draft';
}

/**
 * `_prepare_phantom_line_vals` (stock_move.py:9-20): the create dict for a
 * phantom component line, copying the repair, line type, price and locations
 * from the source move.
 */
export function preparePhantomLineVals(input: {
  readonly self: PhantomLineSelf;
  readonly bomLineProductId: bigint;
  readonly qty: number;
}): PhantomLineVals {
  return {
    repair_id: input.self.repairId,
    repair_line_type: input.self.repairLineType,
    product_id: input.bomLineProductId,
    price_unit: input.self.priceUnit,
    product_uom_qty: input.qty,
    location_id: input.self.locationId,
    location_dest_id: input.self.locationDestId,
    state: 'draft',
  };
}

/**
 * `_prepare_phantom_move_values` (stock_move.py:1-6): add the repair id to the
 * super() values when the move belongs to a repair.
 */
export function preparePhantomMoveValues(input: {
  readonly base: Readonly<Record<string, unknown>>;
  readonly repairId: bigint | null;
}): Record<string, unknown> {
  const result: Record<string, unknown> = { ...input.base };
  if (input.repairId !== null) {
    result.repair_id = input.repairId;
  }
  return result;
}
