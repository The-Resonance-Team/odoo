// Pure ports of fleet.vehicle driver-change decisions.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee).
// Searches and writes stay in the caller: these functions decide which
// records change and to what value.

export interface VehicleCreateValues {
  readonly modelId?: bigint | null;
  readonly stateId?: bigint | null;
  readonly futureDriverId?: bigint | null;
  readonly driverId?: bigint | null;
}

export interface PlanToChangeTargets {
  readonly carDriverIds: readonly bigint[];
  readonly bikeDriverIds: readonly bigint[];
}

/**
 * The first loop of `create` (fleet_vehicle.py:383-413): a future driver on a
 * car/bike that is not in the waiting-list state marks that driver's existing
 * vehicle of the same type as plan-to-change.
 */
export function collectPlanToChangeTargets(
  valsList: ReadonlyArray<VehicleCreateValues>,
  modelVehicleTypeById: ReadonlyMap<bigint, string>,
  waitingListStateId: bigint | null,
): PlanToChangeTargets {
  const carDriverIds = new Set<bigint>();
  const bikeDriverIds = new Set<bigint>();
  for (const vals of valsList) {
    const futureDriverId = vals.futureDriverId ?? null;
    if (futureDriverId === null) {
      continue;
    }
    const stateId = vals.stateId ?? null;
    if (waitingListStateId !== null && waitingListStateId === stateId) {
      continue;
    }
    const vehicleType =
      vals.modelId !== null && vals.modelId !== undefined
        ? modelVehicleTypeById.get(vals.modelId)
        : undefined;
    if (vehicleType === 'bike') {
      bikeDriverIds.add(futureDriverId);
    } else if (vehicleType === 'car') {
      carDriverIds.add(futureDriverId);
    }
  }
  return { carDriverIds: [...carDriverIds], bikeDriverIds: [...bikeDriverIds] };
}

export interface ExistingDriverVehicle {
  readonly id: bigint;
  readonly driverId: bigint | null;
  readonly vehicleType: string | null;
}

/**
 * The two searches after the create loop (fleet_vehicle.py:395-408):
 * `driver_id in targets` and `vehicle_type = car|bike`; those vehicles get
 * `plan_to_change_vehicle = True`.
 */
export function selectPlanToChangeVehicleIds(
  vehicles: ReadonlyArray<ExistingDriverVehicle>,
  targets: PlanToChangeTargets,
): bigint[] {
  const carDrivers = new Set(targets.carDriverIds);
  const bikeDrivers = new Set(targets.bikeDriverIds);
  const ids: bigint[] = [];
  for (const vehicle of vehicles) {
    if (vehicle.driverId === null) {
      continue;
    }
    const matches =
      (vehicle.vehicleType === 'car' && carDrivers.has(vehicle.driverId)) ||
      (vehicle.vehicleType === 'bike' && bikeDrivers.has(vehicle.driverId));
    if (matches) {
      ids.push(vehicle.id);
    }
  }
  return ids;
}

export interface VehicleStateValues {
  readonly id: bigint;
  readonly stateId: bigint | null;
  readonly vehicleType: string | null;
}

/**
 * The `vehicle_types` set of `write` (fleet_vehicle.py:426-447): vehicles not
 * in the waiting-list or new-request state. `stateId` undefined means the
 * write vals have no state, so the record state is used; a present null is
 * Odoo's False and compares equal to a missing new-request state.
 */
export function selectFutureDriverVehicleTypes(
  vehicles: ReadonlyArray<VehicleStateValues>,
  stateId: bigint | null | undefined,
  waitingListStateId: bigint | null,
  newRequestStateId: bigint | null,
): Array<string | null> {
  const types = new Set<string | null>();
  for (const vehicle of vehicles) {
    const effectiveStateId = stateId !== undefined ? stateId : vehicle.stateId;
    if (
      waitingListStateId !== null &&
      (effectiveStateId === waitingListStateId || effectiveStateId === newRequestStateId)
    ) {
      continue;
    }
    types.add(vehicle.vehicleType);
  }
  return [...types];
}

/**
 * The `_read_group` of `write` (fleet_vehicle.py:426-447): vehicles of the
 * future driver, of one of those types, excluding the records being written;
 * only the car and bike groups are marked plan-to-change.
 */
export function selectFutureDriverExistingVehicleIds(
  vehicles: ReadonlyArray<ExistingDriverVehicle>,
  futureDriverId: bigint,
  vehicleTypes: ReadonlyArray<string | null>,
  excludedIds: ReadonlySet<bigint>,
): bigint[] {
  const ids: bigint[] = [];
  for (const vehicle of vehicles) {
    if (excludedIds.has(vehicle.id)) {
      continue;
    }
    if (vehicle.driverId !== futureDriverId) {
      continue;
    }
    if (!vehicleTypes.includes(vehicle.vehicleType)) {
      continue;
    }
    if (vehicle.vehicleType === 'bike' || vehicle.vehicleType === 'car') {
      ids.push(vehicle.id);
    }
  }
  return ids;
}

export interface DriverChangeWriteValues {
  readonly driverId?: bigint | null;
  readonly futureDriverId?: bigint | null;
  readonly planToChangeVehicle?: boolean;
}

export interface DriverChangeCleanupKey {
  readonly driverId: bigint;
  readonly vehicleType: string | null;
}

export interface DriverChangeCleanupUpdate {
  readonly vehicleId: bigint;
  readonly futureDriverId: null;
  readonly planToChangeVehicle: false;
}

export interface DriverChangeCleanup {
  readonly updates: readonly DriverChangeCleanupUpdate[];
  readonly cleanupKeys: readonly DriverChangeCleanupKey[];
  /**
   * The write values after the in-loop mutation. The source writes these to
   * every record of the recordset, so a match also clears the future driver
   * and plan flag on the records that did not match.
   */
  readonly finalValues: DriverChangeWriteValues;
}

export interface DriverChangeVehicle {
  readonly id: bigint;
  readonly driverId: bigint | null;
  readonly futureDriverId: bigint | null;
  readonly vehicleType: string | null;
}

/**
 * The cleanup loop of `write` (fleet_vehicle.py:450-481): when the effective
 * driver becomes the future driver, the record clears both fields and the
 * driver/type pair is used to clear the other vehicles. The source mutates
 * `vals` inside the loop, so after a match the remaining records compare
 * against False; that quirk is kept.
 */
export function planDriverChangeCleanup(
  vehicles: ReadonlyArray<DriverChangeVehicle>,
  values: DriverChangeWriteValues,
): DriverChangeCleanup {
  const hasDriverId = 'driverId' in values;
  const hasFutureDriverId = 'futureDriverId' in values;
  let futureDriverState: bigint | null | undefined = hasFutureDriverId
    ? (values.futureDriverId ?? null)
    : undefined;
  const updates: DriverChangeCleanupUpdate[] = [];
  const cleanupKeys: DriverChangeCleanupKey[] = [];
  let finalValues: DriverChangeWriteValues = values;
  for (const vehicle of vehicles) {
    const driverId = hasDriverId ? (values.driverId ?? null) : vehicle.driverId;
    const futureDriverId =
      futureDriverState !== undefined ? futureDriverState : vehicle.futureDriverId;
    if (driverId !== null && driverId === futureDriverId) {
      cleanupKeys.push({ driverId, vehicleType: vehicle.vehicleType });
      updates.push({
        vehicleId: vehicle.id,
        futureDriverId: null,
        planToChangeVehicle: false,
      });
      futureDriverState = null;
      finalValues = { ...finalValues, futureDriverId: null, planToChangeVehicle: false };
    }
  }
  return { updates, cleanupKeys, finalValues };
}

/**
 * The cleanup search domain (fleet_vehicle.py:466-481): other vehicles with
 * the same future driver and vehicle type, excluding the written records.
 */
export function matchesDriverChangeCleanup(
  vehicle: DriverChangeVehicle,
  keys: ReadonlyArray<DriverChangeCleanupKey>,
  excludedIds: ReadonlySet<bigint>,
): boolean {
  if (excludedIds.has(vehicle.id)) {
    return false;
  }
  return keys.some(
    (key) => vehicle.futureDriverId === key.driverId && vehicle.vehicleType === key.vehicleType,
  );
}
