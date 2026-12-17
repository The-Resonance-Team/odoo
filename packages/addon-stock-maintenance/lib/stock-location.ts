// Pure ports of the stock_maintenance extensions of stock.location.
// Source: odoo-old/addons/stock_maintenance/models/stock_location.py (pinned
// 67611077d3ee):
//   _compute_equipment_count      :9-13
//   action_view_equipments_records :15-18
// The read group and opening the action stay in the caller.

import type { OdooDomain } from '@odoo/addon-maintenance';
import type { LocationTreeNode } from '@odoo/addon-stock';

export interface LocationEquipmentCount {
  readonly locationId: bigint;
  readonly count: number;
}

/**
 * `_compute_equipment_count` (:9-13): each location gets the number of
 * equipment whose location_id is that location, zero when none; equipment at
 * other locations is ignored.
 */
export function computeEquipmentCounts(
  locations: readonly LocationTreeNode[],
  equipmentLocationIds: readonly (bigint | null)[],
): LocationEquipmentCount[] {
  const countsByLocation = new Map<bigint, number>();
  for (const locationId of equipmentLocationIds) {
    if (locationId === null) continue;
    countsByLocation.set(locationId, (countsByLocation.get(locationId) ?? 0) + 1);
  }
  return locations.map((location) => ({
    locationId: location.id,
    count: countsByLocation.get(location.id) ?? 0,
  }));
}

/**
 * `action_view_equipments_records` (:15-18): the maintenance equipment action
 * restricted to this location.
 */
export function buildEquipmentAction(input: {
  readonly baseAction: Readonly<Record<string, unknown>>;
  readonly locationId: bigint;
}): Record<string, unknown> & { readonly domain: OdooDomain } {
  return {
    ...input.baseAction,
    domain: [['location_id', '=', input.locationId]],
  };
}
