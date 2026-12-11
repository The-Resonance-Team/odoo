// Pure ports of fleet.vehicle accept-driver-change, driver history and
// tracking subtype decisions.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee).
// The searches and writes stay in the caller.

export interface AcceptDriverChangeVehicle {
  readonly id: bigint;
  readonly driverId: bigint | null;
  readonly futureDriverId: bigint | null;
  readonly vehicleType: string | null;
  readonly planToChangeVehicle: boolean;
}

export interface AcceptDriverChangeValues {
  readonly driverId: bigint | null;
  readonly futureDriverId: null;
  readonly planToChangeVehicle: false;
}

export interface AcceptDriverChangePlan {
  readonly clearedVehicleIds: readonly bigint[];
  readonly acceptedValues: AcceptDriverChangeValues;
}

/**
 * `action_accept_driver_change` (fleet_vehicle.py:500-512) for one record:
 * other vehicles of the same type already driven by the future driver lose
 * their driver, then this record takes the future driver. `self.vehicle_type`
 * is single-record in the source (`ensure_one`), so the port takes one record.
 */
export function planAcceptDriverChange(
  selfVehicle: AcceptDriverChangeVehicle,
  allVehicles: ReadonlyArray<AcceptDriverChangeVehicle>,
): AcceptDriverChangePlan {
  const futureDriverId = selfVehicle.futureDriverId;
  const clearedVehicleIds: bigint[] = [];
  if (futureDriverId !== null) {
    for (const vehicle of allVehicles) {
      if (vehicle.driverId === futureDriverId && vehicle.vehicleType === selfVehicle.vehicleType) {
        clearedVehicleIds.push(vehicle.id);
      }
    }
  }
  return {
    clearedVehicleIds,
    acceptedValues: {
      driverId: futureDriverId,
      futureDriverId: null,
      planToChangeVehicle: false,
    },
  };
}

export interface DriverHistoryData {
  readonly vehicleId: bigint;
  readonly driverId: bigint;
  readonly dateStart: string;
}

/**
 * `_get_driver_history_data` (fleet_vehicle.py:484-490): the assignation log
 * values for one vehicle.
 */
export function computeDriverHistoryData(
  vehicleId: bigint,
  driverId: bigint,
  dateStart: string,
): DriverHistoryData {
  return { vehicleId, driverId, dateStart };
}

/**
 * `_track_log_get_default_subtype` (fleet_vehicle.py:544-548): driver changes
 * use the fleet driver-updated subtype, everything else the inherited one.
 */
export function selectTrackLogSubtype(
  trackingFieldNames: ReadonlyArray<string>,
  defaultSubtype: string,
): string {
  if (trackingFieldNames.includes('driver_id') || trackingFieldNames.includes('future_driver_id')) {
    return 'fleet.mt_fleet_driver_updated';
  }
  return defaultSubtype;
}
