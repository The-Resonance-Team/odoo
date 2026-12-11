import { describe, expect, test } from 'bun:test';

import {
  checkLicensePlateUnique,
  checkModelCategoryNameUnique,
  checkVehicleStateNameUnique,
  checkVehicleTagNameUnique,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_model_category.py
// (:12-15), fleet_vehicle_state.py (:16-19), fleet_vehicle_tag.py (:14-17) and
// fleet_vehicle.py (:159-162). Odoo cases:
// addons/fleet/tests/test_unique_license_plate.py.

describe('checkModelCategoryNameUnique (_name_uniq, category :12-15)', () => {
  test('a duplicate name is rejected', () => {
    expect(checkModelCategoryNameUnique('SUV', ['SUV'])).toBe('Category name must be unique');
  });

  test('a new or unset name passes', () => {
    expect(checkModelCategoryNameUnique('SUV', ['Van'])).toBeNull();
    expect(checkModelCategoryNameUnique(null, ['SUV'])).toBeNull();
  });
});

describe('checkVehicleStateNameUnique (_fleet_state_name_unique, state :16-19)', () => {
  test('a duplicate name is rejected', () => {
    expect(checkVehicleStateNameUnique('Registered', ['Registered'])).toBe(
      'State name already exists',
    );
  });

  test('a new name passes', () => {
    expect(checkVehicleStateNameUnique('New', ['Registered'])).toBeNull();
  });
});

describe('checkVehicleTagNameUnique (_name_uniq, tag :14-17)', () => {
  test('a duplicate name is rejected', () => {
    expect(checkVehicleTagNameUnique('Pool', ['Pool'])).toBe('Tag name already exists!');
  });

  test('a new name passes', () => {
    expect(checkVehicleTagNameUnique('Pool', ['Electric'])).toBeNull();
  });
});

describe('checkLicensePlateUnique (_unique_license_plate, :159-162)', () => {
  test('the same plate is rejected (test_unique_license_plate_constraint)', () => {
    expect(checkLicensePlateUnique('ABC-123', ['ABC-123'])).toBe(
      'The license plate must be unique',
    );
  });

  test('different plates pass (test_unique_license_plate_allows_different_plates)', () => {
    expect(checkLicensePlateUnique('XYZ-789', ['ABC-123'])).toBeNull();
  });

  test('unset plates never conflict (test_unique_license_plate_allows_none)', () => {
    // Odoo stores False as NULL and PostgreSQL treats NULLs as distinct.
    expect(checkLicensePlateUnique(null, [null, 'ABC-123'])).toBeNull();
  });

  test('an empty string is a value, not NULL', () => {
    // Char.convert_to_cache keeps '' (only False/None become NULL).
    expect(checkLicensePlateUnique('', [''])).toBe('The license plate must be unique');
    expect(checkLicensePlateUnique('', [null])).toBeNull();
  });
});
