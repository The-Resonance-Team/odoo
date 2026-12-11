// Pure ports of the hr_fleet extension of fleet.vehicle.log.services.
// Source: odoo-old/addons/hr_fleet/models/fleet_vehicle_log_services.py
//   _compute_purchaser_id          :15-20
//   _compute_purchaser_employee_id :22-25
// The super() compute and the record writes are ORM and stay in the caller.

export interface ServicePurchaserValues {
  readonly serviceId: bigint;
  /** `purchaser_employee_id` before the compute. */
  readonly purchaserEmployeeId: bigint | null;
  /** `purchaser_employee_id.work_contact_id`. */
  readonly purchaserEmployeeWorkContactId: bigint | null;
}

export interface ServicePurchaserPlan {
  /** Services without a purchaser employee: the super() compute handles them. */
  readonly delegatedServiceIds: readonly bigint[];
  readonly purchaserUpdates: readonly {
    readonly serviceId: bigint;
    readonly purchaserId: bigint | null;
  }[];
}

/**
 * _compute_purchaser_id (:15-20): services with a purchaser employee take
 * that employee's work contact as purchaser; the others are left to the base
 * compute.
 */
export function planServicePurchaserId(
  services: readonly ServicePurchaserValues[],
): ServicePurchaserPlan {
  const delegatedServiceIds: bigint[] = [];
  const purchaserUpdates: { serviceId: bigint; purchaserId: bigint | null }[] = [];
  for (const service of services) {
    if (service.purchaserEmployeeId === null) {
      delegatedServiceIds.push(service.serviceId);
    } else {
      purchaserUpdates.push({
        serviceId: service.serviceId,
        purchaserId: service.purchaserEmployeeWorkContactId,
      });
    }
  }
  return { delegatedServiceIds, purchaserUpdates };
}

/**
 * _compute_purchaser_employee_id (:22-25): the service purchaser employee is
 * the vehicle's driver employee. The vehicle read is the caller's.
 */
export function computeServicePurchaserEmployeeId(
  vehicleDriverEmployeeId: bigint | null,
): bigint | null {
  return vehicleDriverEmployeeId;
}
