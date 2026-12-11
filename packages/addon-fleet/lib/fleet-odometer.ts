// Pure ports of fleet.vehicle odometer behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee).
// The search/create DML stays in the caller.

export interface OdometerEntry {
  readonly value: number;
}

/**
 * `_get_odometer` (fleet_vehicle.py:259-266): the search is
 * `order='value desc', limit=1`, so the displayed value is the highest
 * odometer value, or zero when the vehicle has no odometer log.
 */
export function computeOdometerValue(entries: ReadonlyArray<OdometerEntry>): number {
  let value: number | null = null;
  for (const entry of entries) {
    if (value === null || entry.value > value) {
      value = entry.value;
    }
  }
  return value ?? 0;
}

export interface OdometerVehicle {
  readonly id: bigint;
  readonly odometer: number;
  readonly driverId: bigint | null;
}

export interface OdometerLogWrite {
  readonly value: number;
  readonly date: string;
  readonly vehicleId: bigint;
  readonly driverId: bigint | null;
}

/**
 * `_set_odometer` (fleet_vehicle.py:268-276): one log per vehicle whose
 * odometer is truthy (zero is skipped), dated today, with its driver.
 */
export function planOdometerWrites(
  vehicles: ReadonlyArray<OdometerVehicle>,
  today: string,
): OdometerLogWrite[] {
  const writes: OdometerLogWrite[] = [];
  for (const vehicle of vehicles) {
    if (vehicle.odometer) {
      writes.push({
        value: vehicle.odometer,
        date: today,
        vehicleId: vehicle.id,
        driverId: vehicle.driverId,
      });
    }
  }
  return writes;
}

/**
 * `write` (fleet_vehicle.py:415-417): the odometer may not decrease; the
 * message is raised as a UserError by the caller.
 */
export function checkOdometerWrite(currentOdometer: number, nextOdometer: number): string | null {
  if (nextOdometer < currentOdometer) {
    return 'The odometer value cannot be lower than the previous one.';
  }
  return null;
}
