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

// Pure port of Odoo 20 fleet.vehicle.odometer behavior and the odometer
// value read of fleet.vehicle.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_odometer.py (pinned
// 67611077d3ee):
//   _order                    :10
//   _compute_driver_id        :19-23
//   _compute_vehicle_log_name :25-33
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py:
//   _get_odometer             :259-266
// Recordsets, the ORM and DML stay in the caller.

import { type CalendarDate, compareCalendarDates, dateToPythonString } from './dates';
import { compareNullsFirst, descending } from './ordering';

// ---------------------------------------------------------------------------
// _order = 'date desc' (:10)
// ---------------------------------------------------------------------------

export interface OdometerOrder {
  readonly date: CalendarDate | null;
}

/**
 * _order (:10): date descending. PostgreSQL DESC puts NULL first and the
 * order does not override it; ties keep the caller's order.
 */
export function compareOdometerOrder(left: OdometerOrder, right: OdometerOrder): number {
  return compareNullsFirst(left.date, right.date, descending(compareCalendarDates));
}

// ---------------------------------------------------------------------------
// _compute_driver_id (:19-23)
// ---------------------------------------------------------------------------

export interface OdometerDriverValues {
  readonly driverId: bigint | null;
  readonly vehicleDriverId: bigint | null;
}

/** _compute_driver_id: a set driver is kept, an empty one takes the vehicle driver. */
export function computeOdometerDriverId(values: OdometerDriverValues): bigint | null {
  return values.driverId ?? values.vehicleDriverId;
}

// ---------------------------------------------------------------------------
// _compute_vehicle_log_name (:25-33)
// ---------------------------------------------------------------------------

export interface OdometerLogNameValues {
  readonly vehicleName: string | null;
  readonly date: CalendarDate | null;
}

/**
 * _compute_vehicle_log_name: "vehicle / date", the date alone without a
 * vehicle name, or the Python string of the missing parts ('False' for an
 * unset date, exactly as `str(record.date)` renders it).
 */
export function computeOdometerLogName(values: OdometerLogNameValues): string {
  const name = values.vehicleName;
  if (!name) {
    return dateToPythonString(values.date);
  }
  if (values.date) {
    return name + ' / ' + values.date;
  }
  return name;
}

// ---------------------------------------------------------------------------
// _get_odometer (fleet_vehicle.py:259-266)
// ---------------------------------------------------------------------------

/**
 * _get_odometer: the odometer search `order='value desc', limit=1` reads the
 * highest value, and an empty search assigns 0. A SQL tie returns an
 * arbitrary row; the port keeps the first input value. PostgreSQL orders NaN
 * above every number, so a NaN odometer value wins.
 */
export function selectLatestOdometerValue(values: readonly number[]): number {
  let latest: number | null = null;
  for (const value of values) {
    // PostgreSQL orders NaN above every number, so DESC reads it first.
    const nanWins = Number.isNaN(value) && !Number.isNaN(latest);
    if (latest === null || value > latest || nanWins) {
      latest = value;
    }
  }
  return latest ?? 0;
}
