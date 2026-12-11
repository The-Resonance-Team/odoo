import { describe, expect, test } from 'bun:test';

import {
  computeUnsubscribePartnerIds,
  planDriverUnassignLogClose,
  planDriverWriteVals,
  selectDriverEmployee,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_fleet/models/fleet_vehicle.py
//   _compute_driver_employee_id :26-45, _compute_future_driver_employee_id
//   :47-66, _update_create_write_vals :68-104, write :112-131.
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_driver_employee_multi_company, test_driver_employee_other_company,
// test_driver_sync_with_employee, test_change_driver_in_user_timezone).

describe('selectDriverEmployee (_compute_driver_employee_id, :26-45)', () => {
  const rows = [
    { partnerId: 10n, companyId: 1n, employeeIds: [100n] },
    { partnerId: 10n, companyId: 2n, employeeIds: [200n] },
  ];

  test('the employee of the vehicle company wins', () => {
    // test_driver_employee_multi_company: the car is created with the other
    // company and its driver partner; the other company employee is chosen.
    expect(selectDriverEmployee({ rows, partnerId: 10n, companyId: 2n })).toBe(200n);
  });

  test('without an employee in that company the partner match falls back', () => {
    // test_driver_employee_other_company: the vehicle company has no employee
    // for the partner, so the employee of the partner is used.
    expect(selectDriverEmployee({ rows, partnerId: 10n, companyId: 3n })).toBe(200n);
    expect(selectDriverEmployee({ rows, partnerId: 10n, companyId: null })).toBe(200n);
  });

  test('no partner or no employee gives False', () => {
    expect(selectDriverEmployee({ rows, partnerId: null, companyId: 1n })).toBeNull();
    expect(
      selectDriverEmployee({
        rows: [{ partnerId: 10n, companyId: 1n, employeeIds: [] }],
        partnerId: 10n,
        companyId: 1n,
      }),
    ).toBeNull();
  });

  test('the first employee of a group is taken', () => {
    expect(
      selectDriverEmployee({
        rows: [{ partnerId: 10n, companyId: 1n, employeeIds: [101n, 102n] }],
        partnerId: 10n,
        companyId: 1n,
      }),
    ).toBe(101n);
  });
});

describe('planDriverWriteVals (_update_create_write_vals, :68-104)', () => {
  test('an employee value copies its work contact to the partner field', () => {
    expect(
      planDriverWriteVals({ driver_employee_id: 5n }, { driverEmployeeWorkContactId: 9n }),
    ).toEqual({ driver_employee_id: 5n, driver_id: 9n });
  });

  test('a cleared employee clears the partner field', () => {
    expect(planDriverWriteVals({ driver_employee_id: null }, {})).toEqual({
      driver_employee_id: null,
      driver_id: null,
    });
  });

  test('a partner value copies back only a single employee', () => {
    expect(planDriverWriteVals({ driver_id: 9n }, { driverPartnerEmployeeIds: [5n] })).toEqual({
      driver_id: 9n,
      driver_employee_id: 5n,
    });
    expect(planDriverWriteVals({ driver_id: 9n }, { driverPartnerEmployeeIds: [5n, 6n] })).toEqual({
      driver_id: 9n,
      driver_employee_id: null,
    });
    expect(planDriverWriteVals({ driver_id: null }, {})).toEqual({
      driver_id: null,
      driver_employee_id: null,
    });
  });

  test('the future driver follows the same rules', () => {
    expect(
      planDriverWriteVals(
        { future_driver_employee_id: 5n },
        { futureDriverEmployeeWorkContactId: 9n },
      ),
    ).toEqual({ future_driver_employee_id: 5n, future_driver_id: 9n });
    expect(
      planDriverWriteVals({ future_driver_id: 9n }, { futureDriverPartnerEmployeeIds: [5n] }),
    ).toEqual({ future_driver_id: 9n, future_driver_employee_id: 5n });
  });

  test('the employee branch wins when both keys are present', () => {
    // Odoo's if / elif: driver_id is overwritten from the employee.
    expect(
      planDriverWriteVals(
        { driver_employee_id: 5n, driver_id: 99n },
        { driverEmployeeWorkContactId: 9n },
      ),
    ).toEqual({ driver_employee_id: 5n, driver_id: 9n });
  });
});

describe('planDriverUnassignLogClose (write, :112-122)', () => {
  const today = '2026-01-15';
  const vehicles = [
    { vehicleId: 1n, driverEmployeeId: 7n, openAssignationLogIds: [11n, 12n] },
    { vehicleId: 2n, driverEmployeeId: null, openAssignationLogIds: [13n] },
  ];

  test('clearing the driver employee closes every open assignation log', () => {
    // test_change_driver_in_user_timezone: the previous assignation is closed
    // on the same user-local day the new one starts.
    expect(planDriverUnassignLogClose({ newDriverEmployeeId: null, vehicles, today })).toEqual([
      { assignationLogId: 11n, dateEnd: today },
      { assignationLogId: 12n, dateEnd: today },
    ]);
  });

  test('an absent key or a new employee closes nothing', () => {
    expect(planDriverUnassignLogClose({ newDriverEmployeeId: undefined, vehicles, today })).toEqual(
      [],
    );
    expect(planDriverUnassignLogClose({ newDriverEmployeeId: 8n, vehicles, today })).toEqual([]);
  });
});

describe('computeUnsubscribePartnerIds (write, :124-131)', () => {
  const vehicles = [
    { vehicleId: 1n, driverEmployeeId: 7n, driverPartnerIds: [9n], driverUserPartnerId: 10n },
    { vehicleId: 2n, driverEmployeeId: null, driverPartnerIds: [11n], driverUserPartnerId: null },
  ];

  test('the old driver partner and user partner are unsubscribed', () => {
    expect(computeUnsubscribePartnerIds({ newDriverEmployeeId: 8n, vehicles })).toEqual([
      { vehicleId: 1n, partnerIds: [9n, 10n] },
    ]);
  });

  test('the same employee or an absent key unsubscribes nothing', () => {
    expect(computeUnsubscribePartnerIds({ newDriverEmployeeId: 7n, vehicles })).toEqual([]);
    expect(computeUnsubscribePartnerIds({ newDriverEmployeeId: undefined, vehicles })).toEqual([]);
  });

  test('a cleared employee unsubscribes the previous driver', () => {
    expect(computeUnsubscribePartnerIds({ newDriverEmployeeId: null, vehicles })).toEqual([
      { vehicleId: 1n, partnerIds: [9n, 10n] },
    ]);
  });
});
