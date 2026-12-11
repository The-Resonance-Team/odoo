// Pure ports of the hr_fleet extension of fleet.vehicle.log.contract.
// Source: odoo-old/addons/hr_fleet/models/fleet_vehicle_log_contract.py
//   purchaser_employee_id related :10-13
// The action_open_employee window action (:15-23) is a view and stays out of
// scope.

/**
 * `purchaser_employee_id` related `vehicle_id.driver_employee_id` (:10-13):
 * the contract purchaser follows the vehicle driver employee. The related
 * read is the caller's.
 */
export function computeContractPurchaserEmployeeId(
  vehicleDriverEmployeeId: bigint | null,
): bigint | null {
  return vehicleDriverEmployeeId;
}
