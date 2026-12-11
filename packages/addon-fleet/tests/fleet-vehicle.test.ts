import { describe, expect, test } from 'bun:test';

import {
  computeAnalyticName,
  computeCountAll,
  computeLicensePlateDefault,
  computeModelFieldValues,
  computeServiceActivity,
  computeVehicleName,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle.py (pinned
// 67611077d3ee). Odoo cases: addons/fleet/tests/test_vehicle_model_fields.py.

describe('computeVehicleName (_compute_vehicle_name, :240-249)', () => {
  test('license plate and brand/model are joined by ": "', () => {
    expect(
      computeVehicleName({
        licensePlate: 'ABC-123',
        hasModel: true,
        modelBrandName: 'Toyota',
        modelName: 'Corolla',
      }),
    ).toBe('ABC-123: Toyota/Corolla');
  });

  test('the model alone uses brand/name', () => {
    expect(computeVehicleName({ hasModel: true, modelBrandName: 'Audi', modelName: 'A3' })).toBe(
      'Audi/A3',
    );
  });

  test('a missing brand or model name is stripped from the edges', () => {
    // f"{brand or ''}/{name or ''}".strip('/').
    expect(computeVehicleName({ hasModel: true, modelName: 'A3' })).toBe('A3');
    expect(computeVehicleName({ hasModel: true, modelBrandName: 'Audi' })).toBe('Audi');
  });

  test('no plate and no model is the fallback name', () => {
    expect(computeVehicleName({ hasModel: false })).toBe('Unnamed Vehicle');
  });

  test('a model with empty names does not hide the plate join', () => {
    // The join is truthy even when the model part is empty.
    expect(computeVehicleName({ licensePlate: 'ABC', hasModel: true })).toBe('ABC: ');
  });

  test('the plate alone is the name', () => {
    expect(computeVehicleName({ licensePlate: 'ABC', hasModel: false })).toBe('ABC');
  });
});

describe('computeLicensePlateDefault (default_get, :38-44)', () => {
  test('the default name fills an absent plate', () => {
    expect(
      computeLicensePlateDefault({
        hasLicensePlate: false,
        defaultName: 'New car',
      }),
    ).toBe('New car');
  });

  test('an existing plate wins over the default name', () => {
    expect(
      computeLicensePlateDefault({
        hasLicensePlate: true,
        defaultName: 'New car',
      }),
    ).toBeNull();
  });

  test('a default plate wins over the default name', () => {
    expect(
      computeLicensePlateDefault({
        hasLicensePlate: false,
        defaultLicensePlate: 'XYZ',
        defaultName: 'New car',
      }),
    ).toBeNull();
  });

  test('no default name sets nothing', () => {
    expect(computeLicensePlateDefault({ hasLicensePlate: false })).toBeNull();
  });
});

describe('computeServiceActivity (_compute_service_activity, :164-168)', () => {
  test('the first sorted non-planned state wins', () => {
    expect(computeServiceActivity(['today', 'overdue', 'planned', false])).toBe('overdue');
  });

  test('only planned or empty states mean none', () => {
    expect(computeServiceActivity(['planned', false, null])).toBe('none');
    expect(computeServiceActivity([])).toBe('none');
  });
});

describe('computeModelFieldValues (_load_fields_from_model, :170-186)', () => {
  const model = {
    transmission: 'automatic',
    default_co2: 120,
    default_fuel_type: 'electric',
    category_id: 7n,
    vehicle_range: 450,
    seats: 0,
    model_year: '',
  };

  test('model values are copied to the differently named vehicle fields', () => {
    // MODEL_FIELDS_TO_VEHICLE: default_co2 -> co2, default_fuel_type -> fuel_type.
    expect(computeModelFieldValues(model, ['co2', 'fuel_type', 'category_id'])).toEqual({
      co2: 120,
      fuel_type: 'electric',
      category_id: 7n,
    });
  });

  test('vehicle_range from the model is copied (test_vehicle_model_fields.py)', () => {
    // The test creates an Electric model with vehicle_range 450 and asserts the
    // vehicle receives 450; the later vehicle edit is DML, not pure.
    expect(computeModelFieldValues(model, ['vehicle_range'])).toEqual({
      vehicle_range: 450,
    });
  });

  test('unrequested fields are not copied', () => {
    expect(computeModelFieldValues(model, ['transmission'])).toEqual({
      transmission: 'automatic',
    });
  });

  test('falsy model values are skipped like Python truthiness', () => {
    // seats is 0 and model_year is ''; Odoo copies neither.
    expect(computeModelFieldValues(model, ['seats', 'model_year'])).toEqual({});
  });
});

describe('computeAnalyticName (_get_analytic_name, :345-347)', () => {
  test('the plate is used when set', () => {
    expect(computeAnalyticName('ABC-123')).toBe('ABC-123');
  });

  test('a missing plate falls back to No plate', () => {
    expect(computeAnalyticName(null)).toBe('No plate');
  });
});

describe('computeCountAll (_compute_count_all, :278-306)', () => {
  const base = {
    vehicleId: 1n,
    active: true,
    odometerCounts: new Map([[1n, 4]]),
    serviceCounts: new Map([
      [
        1n,
        new Map([
          [true, 2],
          [false, 5],
        ]),
      ],
    ]),
    contractCounts: new Map([
      [
        1n,
        new Map([
          [true, 3],
          [false, 6],
        ]),
      ],
    ]),
    historyCounts: new Map([[1n, 7]]),
  };

  test('counts are looked up per vehicle and active flag', () => {
    expect(computeCountAll(base)).toEqual({
      odometerCount: 4,
      serviceCount: 2,
      contractCount: 3,
      historyCount: 7,
    });
    expect(computeCountAll({ ...base, active: false })).toEqual({
      odometerCount: 4,
      serviceCount: 5,
      contractCount: 6,
      historyCount: 7,
    });
  });

  test('a missing vehicle counts zero', () => {
    expect(computeCountAll({ ...base, vehicleId: 9n })).toEqual({
      odometerCount: 0,
      serviceCount: 0,
      contractCount: 0,
      historyCount: 0,
    });
  });
});
