import { describe, expect, test } from 'bun:test';

import {
  computeContractPurchaserEmployeeId,
  computeOdometerDriverEmployeeId,
  computeServicePurchaserEmployeeId,
  planServicePurchaserId,
} from '../index';

// Odoo 20 source:
//   odoo-old/addons/hr_fleet/models/fleet_vehicle_log_contract.py:10-13
//     (purchaser_employee_id related)
//   odoo-old/addons/hr_fleet/models/fleet_vehicle_log_services.py:15-25
//     (_compute_purchaser_id, _compute_purchaser_employee_id)
//   odoo-old/addons/hr_fleet/models/fleet_vehicle_odometer.py:10-13
//     (driver_employee_id related)
// No Odoo test covers these related fields.

describe('related employee fields', () => {
  test('the contract purchaser employee is the vehicle driver employee', () => {
    expect(computeContractPurchaserEmployeeId(7n)).toBe(7n);
    expect(computeContractPurchaserEmployeeId(null)).toBeNull();
  });

  test('the odometer driver employee is the vehicle driver employee', () => {
    expect(computeOdometerDriverEmployeeId(7n)).toBe(7n);
    expect(computeOdometerDriverEmployeeId(null)).toBeNull();
  });

  test('the service purchaser employee is the vehicle driver employee', () => {
    expect(computeServicePurchaserEmployeeId(7n)).toBe(7n);
    expect(computeServicePurchaserEmployeeId(null)).toBeNull();
  });
});

describe('planServicePurchaserId (_compute_purchaser_id, :15-20)', () => {
  test('services with an employee take its work contact, the others delegate', () => {
    expect(
      planServicePurchaserId([
        { serviceId: 1n, purchaserEmployeeId: 5n, purchaserEmployeeWorkContactId: 50n },
        { serviceId: 2n, purchaserEmployeeId: null, purchaserEmployeeWorkContactId: null },
        { serviceId: 3n, purchaserEmployeeId: 6n, purchaserEmployeeWorkContactId: null },
      ]),
    ).toEqual({
      delegatedServiceIds: [2n],
      purchaserUpdates: [
        { serviceId: 1n, purchaserId: 50n },
        { serviceId: 3n, purchaserId: null },
      ],
    });
  });
});
