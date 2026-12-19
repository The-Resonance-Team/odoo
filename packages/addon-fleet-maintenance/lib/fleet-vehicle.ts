// Pure port of the fleet_maintenance extension of fleet.vehicle.
// Source: odoo-old/addons/fleet_maintenance/models/fleet_vehicle.py (pinned
// 67611077d3ee)
//   _compute_equipment_count :12-20

export interface EquipmentCountValues {
  readonly vehicleId: bigint;
  /**
   * `maintenance.equipment._read_group([('vehicle_id', 'in', ids)],
   * ['vehicle_id'], ['__count'])` as vehicle id -> count.
   */
  readonly equipmentCounts: ReadonlyMap<bigint, number>;
}

/**
 * `_compute_equipment_count` (:12-20): a vehicle's count is its read-group
 * row, or zero when it has no equipment. The read group is the caller's.
 */
export function computeEquipmentCount(values: EquipmentCountValues): number {
  return values.equipmentCounts.get(values.vehicleId) ?? 0;
}
