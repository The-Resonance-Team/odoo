import { describe, expect, test } from 'bun:test';

import {
  checkWorkContactId,
  computeEmployeeCarsCount,
  computeLicensePlate,
  planWorkContactCarSync,
  searchLicensePlateDomain,
  WORK_CONTACT_CAR_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_fleet/models/hr_employee.py
//   _compute_license_plate :40-43, _search_license_plate :45-51,
//   _compute_employee_cars_count :53-59, _check_work_contact_id :61-69,
//   write :71-93.
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_driver_sync_with_employee, test_driver_sync_with_employee_without_contact).

describe('computeLicensePlate (_compute_license_plate, :40-43)', () => {
  test('the plates of the employee cars are joined by spaces', () => {
    expect(computeLicensePlate(['AA-123-BB', null, 'CC-456-DD'])).toBe('AA-123-BB CC-456-DD');
  });

  test('cars without a plate are filtered out', () => {
    expect(computeLicensePlate([null, '', undefined])).toBe('');
    expect(computeLicensePlate([])).toBe('');
  });
});

describe('searchLicensePlateDomain (_search_license_plate, :45-51)', () => {
  test('a positive operator searches the car plates', () => {
    expect(searchLicensePlateDomain('=', 'AA-123-BB')).toEqual([
      ['car_ids.license_plate', '=', 'AA-123-BB'],
    ]);
  });

  test('in with a falsy value also matches employees without cars', () => {
    // Python's False in value is an equality: 0 counts as False, '' does not.
    expect(searchLicensePlateDomain('in', [1n, false])).toEqual([
      '|',
      ['car_ids.license_plate', 'in', [1n, false]],
      ['car_ids', '=', false],
    ]);
    expect(searchLicensePlateDomain('in', [0])).toEqual([
      '|',
      ['car_ids.license_plate', 'in', [0]],
      ['car_ids', '=', false],
    ]);
    expect(searchLicensePlateDomain('in', [1n])).toEqual([['car_ids.license_plate', 'in', [1n]]]);
    expect(searchLicensePlateDomain('in', [''])).toEqual([['car_ids.license_plate', 'in', ['']]]);
  });

  test('negative operators are not implemented, like Odoo', () => {
    for (const operator of ['!=', 'not in', 'not like', 'not ilike', 'not any']) {
      expect(searchLicensePlateDomain(operator, 'X')).toBeNull();
    }
  });
});

describe('computeEmployeeCarsCount (_compute_employee_cars_count, :53-59)', () => {
  test('each employee gets its assigned count, 0 without a row', () => {
    expect(
      computeEmployeeCarsCount(
        [1n, 2n, 3n],
        [
          { driverEmployeeId: 1n, count: 2 },
          { driverEmployeeId: 3n, count: 1 },
        ],
      ),
    ).toEqual([
      { employeeId: 1n, count: 2 },
      { employeeId: 2n, count: 0 },
      { employeeId: 3n, count: 1 },
    ]);
  });
});

describe('checkWorkContactId (_check_work_contact_id, :61-69)', () => {
  const car = { carId: 1n, driverEmployeeId: 7n, futureDriverEmployeeId: null };

  test('removing the address of an employee with a car is refused', () => {
    expect(checkWorkContactId([{ employeeId: 7n, workContactId: null }], [car])).toBe(
      WORK_CONTACT_CAR_MESSAGE,
    );
  });

  test('an employee that keeps an address, or has no car, passes', () => {
    expect(checkWorkContactId([{ employeeId: 7n, workContactId: 9n }], [car])).toBeNull();
    expect(checkWorkContactId([{ employeeId: 7n, workContactId: null }], [])).toBeNull();
    expect(
      checkWorkContactId(
        [{ employeeId: 7n, workContactId: null }],
        [{ ...car, driverEmployeeId: 8n }],
      ),
    ).toBeNull();
  });
});

describe('planWorkContactCarSync (write, :71-93)', () => {
  const cars = [
    { carId: 1n, driverEmployeeId: 7n, futureDriverEmployeeId: null },
    { carId: 2n, driverEmployeeId: null, futureDriverEmployeeId: 7n },
    { carId: 3n, driverEmployeeId: 7n, futureDriverEmployeeId: 7n },
    { carId: 4n, driverEmployeeId: 8n, futureDriverEmployeeId: null },
  ];

  test('the driver and future driver partners follow the new work contact', () => {
    expect(
      planWorkContactCarSync({
        employeeId: 7n,
        oldWorkContactId: 9n,
        newWorkContactId: 10n,
        cars,
      }),
    ).toEqual([
      { carId: 1n, field: 'driver_id', partnerId: 10n },
      { carId: 3n, field: 'driver_id', partnerId: 10n },
      { carId: 2n, field: 'future_driver_id', partnerId: 10n },
      { carId: 3n, field: 'future_driver_id', partnerId: 10n },
    ]);
  });

  test('an unchanged work contact writes nothing', () => {
    expect(
      planWorkContactCarSync({
        employeeId: 7n,
        oldWorkContactId: 9n,
        newWorkContactId: 9n,
        cars,
      }),
    ).toEqual([]);
  });

  test('a cleared work contact writes False on the cars', () => {
    expect(
      planWorkContactCarSync({
        employeeId: 7n,
        oldWorkContactId: 9n,
        newWorkContactId: null,
        cars: [cars[0]],
      }),
    ).toEqual([{ carId: 1n, field: 'driver_id', partnerId: null }]);
  });
});
