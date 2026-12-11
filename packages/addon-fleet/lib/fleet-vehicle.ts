// Pure ports of the fleet.vehicle computes that do not read the database.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned 67611077d3ee).
// Recordsets, search, cache and DML stay in the caller: these functions only
// decide a value.

import { isOdooTruthy } from './fleet-common';

export interface LicensePlateDefaultValues {
  /** Whether the super `default_get` result already carries `license_plate`. */
  readonly hasLicensePlate: boolean;
  /** `context.get('default_license_plate')`. */
  readonly defaultLicensePlate?: string | null;
  /** `context.get('default_name')`. */
  readonly defaultName?: string | null;
}

/**
 * `default_get` (fleet_vehicle.py:38-44): a default name fills the license
 * plate only when neither an existing plate nor a default plate is present.
 */
export function computeLicensePlateDefault(values: LicensePlateDefaultValues): string | null {
  if (
    !values.hasLicensePlate &&
    !isOdooTruthy(values.defaultLicensePlate) &&
    isOdooTruthy(values.defaultName)
  ) {
    return values.defaultName ?? null;
  }
  return null;
}

export interface VehicleNameValues {
  readonly licensePlate?: string | null;
  /** Whether `record.model_id` is set; the brand and model names only apply then. */
  readonly hasModel: boolean;
  readonly modelBrandName?: string | null;
  readonly modelName?: string | null;
}

/** Python `str.strip('/')`: remove leading and trailing slashes. */
function stripSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, '');
}

/**
 * `_compute_vehicle_name` (fleet_vehicle.py:240-249): license plate first,
 * then `brand/name` for a set model, joined by ': '. An empty result falls
 * back to "Unnamed Vehicle".
 */
export function computeVehicleName(values: VehicleNameValues): string {
  const nameParts: string[] = [];
  const licensePlate = values.licensePlate;
  if (licensePlate) {
    nameParts.push(licensePlate);
  }
  if (values.hasModel) {
    const modelPart = `${values.modelBrandName ?? ''}/${values.modelName ?? ''}`;
    nameParts.push(stripSlashes(modelPart));
  }
  const joined = nameParts.length > 0 ? nameParts.join(': ') : '';
  return joined || 'Unnamed Vehicle';
}

/**
 * `_compute_service_activity` (fleet_vehicle.py:164-168): the alphabetically
 * first non-planned activity state of the service logs, or 'none'.
 */
export function computeServiceActivity(
  activityStates: ReadonlyArray<string | false | null | undefined>,
): string {
  const states = new Set<string>();
  for (const state of activityStates) {
    if (state && state !== 'planned') {
      states.add(state);
    }
  }
  return states.size > 0 ? [...states].sort()[0] : 'none';
}

/**
 * `MODEL_FIELDS_TO_VEHICLE` (fleet_vehicle.py:14-21): model field name first,
 * vehicle field name second, in source order.
 */
const MODEL_FIELDS_TO_VEHICLE: ReadonlyArray<readonly [string, string]> = [
  ['transmission', 'transmission'],
  ['model_year', 'model_year'],
  ['electric_assistance', 'electric_assistance'],
  ['seats', 'seats'],
  ['doors', 'doors'],
  ['default_co2', 'co2'],
  ['co2_standard', 'co2_standard'],
  ['default_fuel_type', 'fuel_type'],
  ['power', 'power'],
  ['horsepower', 'horsepower'],
  ['category_id', 'category_id'],
  ['vehicle_range', 'vehicle_range'],
  ['power_unit', 'power_unit'],
  ['range_unit', 'range_unit'],
];

export type ModelFieldRecord = Readonly<Record<string, unknown>>;

/**
 * `_load_fields_from_model` (fleet_vehicle.py:170-186): copy only the
 * requested vehicle fields, and only when the model value is truthy.
 */
export function computeModelFieldValues(
  model: ModelFieldRecord,
  fieldsToLoad: ReadonlyArray<string>,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [modelField, vehicleField] of MODEL_FIELDS_TO_VEHICLE) {
    if (fieldsToLoad.includes(vehicleField) && isOdooTruthy(model[modelField])) {
      values[vehicleField] = model[modelField];
    }
  }
  return values;
}

/** `_get_analytic_name` (fleet_vehicle.py:345-347): plate or 'No plate'. */
export function computeAnalyticName(licensePlate: string | null): string {
  return licensePlate || 'No plate';
}

export interface CountAllValues {
  readonly vehicleId: bigint;
  readonly active: boolean;
  readonly odometerCounts: ReadonlyMap<bigint, number>;
  readonly serviceCounts: ReadonlyMap<bigint, ReadonlyMap<boolean, number>>;
  readonly contractCounts: ReadonlyMap<bigint, ReadonlyMap<boolean, number>>;
  readonly historyCounts: ReadonlyMap<bigint, number>;
}

export interface VehicleCounts {
  readonly odometerCount: number;
  readonly serviceCount: number;
  readonly contractCount: number;
  readonly historyCount: number;
}

/**
 * `_compute_count_all` (fleet_vehicle.py:278-306): the read-group rows are an
 * input; the only remaining behavior is the per-record lookup, where a
 * missing key counts as zero and services/contracts are keyed by `active`.
 */
export function computeCountAll(values: CountAllValues): VehicleCounts {
  return {
    odometerCount: values.odometerCounts.get(values.vehicleId) ?? 0,
    serviceCount: values.serviceCounts.get(values.vehicleId)?.get(values.active) ?? 0,
    contractCount: values.contractCounts.get(values.vehicleId)?.get(values.active) ?? 0,
    historyCount: values.historyCounts.get(values.vehicleId) ?? 0,
  };
}
