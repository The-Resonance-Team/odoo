// Pure ports of the fleet master-data unique-name constraints.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_model_category.py,
// fleet_vehicle_state.py and fleet_vehicle_tag.py (pinned 67611077d3ee).
// PostgreSQL treats NULLs as distinct, so an unset name never conflicts.

function checkUniqueName(
  name: string | null,
  existingNames: Iterable<string | null>,
  message: string,
): string | null {
  if (name === null) {
    return null;
  }
  for (const existing of existingNames) {
    if (existing === name) {
      return message;
    }
  }
  return null;
}

/**
 * `_name_uniq` (fleet_vehicle_model_category.py:12-15): UNIQUE (name),
 * "Category name must be unique".
 */
export function checkModelCategoryNameUnique(
  name: string | null,
  existingNames: Iterable<string | null>,
): string | null {
  return checkUniqueName(name, existingNames, 'Category name must be unique');
}

/**
 * `_fleet_state_name_unique` (fleet_vehicle_state.py:16-19): unique(name),
 * "State name already exists".
 */
export function checkVehicleStateNameUnique(
  name: string | null,
  existingNames: Iterable<string | null>,
): string | null {
  return checkUniqueName(name, existingNames, 'State name already exists');
}

/**
 * `_name_uniq` (fleet_vehicle_tag.py:14-17): unique(name), "Tag name already
 * exists!".
 */
export function checkVehicleTagNameUnique(
  name: string | null,
  existingNames: Iterable<string | null>,
): string | null {
  return checkUniqueName(name, existingNames, 'Tag name already exists!');
}

/**
 * `_unique_license_plate` (fleet_vehicle.py:159-162): UNIQUE(license_plate),
 * "The license plate must be unique". Odoo stores False as NULL, so unset
 * plates never conflict; an empty string is a value and does conflict.
 */
export function checkLicensePlateUnique(
  licensePlate: string | null,
  existingPlates: Iterable<string | null>,
): string | null {
  return checkUniqueName(licensePlate, existingPlates, 'The license plate must be unique');
}
