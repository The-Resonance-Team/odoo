// Shared pure helpers for the fleet addon port.
// Source: odoo-old/addons/fleet/models/fleet_vehicle.py and
// fleet_vehicle_model.py (pinned 67611077d3ee).

/** Selection pairs `_get_year_selection` builds from 1970 to the current year. */
export type YearSelection = ReadonlyArray<readonly [string, number]>;

/**
 * `_get_year_selection` (fleet_vehicle.py:34-36, fleet_vehicle_model.py:28-30):
 * one `(str(year), year)` pair per year from 1970 through the current year.
 */
export function getYearSelection(currentYear: number): YearSelection {
  const years: Array<[string, number]> = [];
  for (let year = 1970; year <= currentYear; year += 1) {
    years.push([String(year), year]);
  }
  return years;
}

export type RangeUnit = 'km' | 'mi';
export type Co2EmissionUnit = 'g/km' | 'g/mi';

/**
 * `_compute_co2_emission_unit` (fleet_vehicle.py:251-257,
 * fleet_vehicle_model.py:95-101): kilometres display g/km, anything else g/mi.
 */
export function computeCo2EmissionUnit(rangeUnit: RangeUnit): Co2EmissionUnit {
  return rangeUnit === 'km' ? 'g/km' : 'g/mi';
}

/**
 * Python truthiness for Odoo field values, used where the source tests a
 * value directly (`if model[model_field]`, `if vehicle.odometer`).
 */
export function isOdooTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (value === 0 || value === 0n || value === '') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (value instanceof Map || value instanceof Set) {
    return value.size > 0;
  }
  return true;
}
