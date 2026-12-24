// Pure ports of Odoo 20 repair stock.move decisions
// (addons/repair/models/stock_move.py).
//
// Sources (pinned odoo-old 67611077d3ee):
//   MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR
//   _is_consuming (:289-290)
//   _should_be_assigned (:308-311)
//   _split (:313-317)
//   action_show_details recycle context (:319-323)

export const REPAIR_LINE_TYPES = ['add', 'remove', 'recycle'] as const;
export type RepairLineType = (typeof REPAIR_LINE_TYPES)[number];

export const MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR = {
  add: { location_id: 'location_id', location_dest_id: 'location_dest_id' },
  remove: { location_id: 'location_dest_id', location_dest_id: 'parts_location_id' },
  recycle: { location_id: 'location_dest_id', location_dest_id: 'recycle_location_id' },
} as const;

/** _is_consuming (:289-290): repair add moves consume stock. */
export function isRepairConsumingMove(input: {
  readonly hasRepairId: boolean;
  readonly repairLineType: string | null;
}): boolean {
  return input.hasRepairId && input.repairLineType === 'add';
}

/** _should_be_assigned (:308-311): repair moves are never auto-assigned here. */
export function shouldAssignRepairMove(hasRepairId: boolean): boolean {
  return !hasRepairId;
}

/** _split (:313-317): repair moves do not split when done partially. */
export function shouldSplitRepairMove(hasRepairId: boolean): boolean {
  return !hasRepairId;
}

/** action_show_details (:319-323): recycle lines hide quant and show destination. */
export function repairMoveShowDetailsContext(repairLineType: string | null): {
  readonly show_quant?: boolean;
  readonly show_destination_location?: boolean;
} {
  if (repairLineType === 'recycle') {
    return { show_quant: false, show_destination_location: true };
  }
  return {};
}
