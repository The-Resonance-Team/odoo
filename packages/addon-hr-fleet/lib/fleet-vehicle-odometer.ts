// Pure ports of the hr_fleet extension of fleet.vehicle.odometer.
// Source: odoo-old/addons/hr_fleet/models/fleet_vehicle_odometer.py
//   driver_employee_id related :10-13

/**
 * `driver_employee_id` related `vehicle_id.driver_employee_id` (:10-13):
 * the odometer driver employee follows the vehicle driver employee. The
 * related read is the caller's.
 */
export function computeOdometerDriverEmployeeId(
  vehicleDriverEmployeeId: bigint | null,
): bigint | null {
  return vehicleDriverEmployeeId;
}
